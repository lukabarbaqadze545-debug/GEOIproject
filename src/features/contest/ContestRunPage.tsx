/**
 * Contest Mode — the distraction-free run screen.
 *
 * Deliberately stripped: the clock, the problem list, and a status control per
 * problem. No analytics, no navigation, no backlog. Everything persists on
 * every change, so closing the tab mid-contest loses nothing, and the clock is
 * derived from wall time so a locked phone does not stop it.
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { Button, Card, Input } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useContest } from '@/state/queries';
import { contestsRepo, sessionsRepo, upsolveRepo } from '@/db/repositories';
import { contestElapsed, contestRemaining, isExpired, summariseContest } from './contestLogic';
import {
  CONTEST_PROBLEM_STATUSES,
  CONTEST_PROBLEM_STATUS_LABELS,
  type ContestProblem,
  type ContestProblemStatus,
} from '@/domain/types';
import { formatClockDuration } from '@/lib/time';
import { todayKey } from '@/lib/date';

const STATUS_STYLE: Record<ContestProblemStatus, string> = {
  not_attempted: 'border-border bg-surface-2 text-dim',
  attempted: 'border-warning/40 bg-warning-soft text-warning',
  partial: 'border-info/40 bg-info-soft text-info',
  solved: 'border-positive/40 bg-positive-soft text-positive',
};

export function ContestRunPage() {
  const { id } = useParams<{ id: string }>();
  const contest = useContest(id);
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [, setTick] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // One tick per second; the numbers themselves come from wall clock.
  useEffect(() => {
    if (contest?.status !== 'running') return;
    const timer = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(timer);
  }, [contest?.status]);

  // Warn before closing the tab mid-contest.
  useEffect(() => {
    if (contest?.status !== 'running') return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [contest?.status]);

  const remaining = contest ? contestRemaining(contest) : 0;
  const elapsed = contest ? contestElapsed(contest) : 0;
  const expired = contest ? isExpired(contest) : false;
  const summary = useMemo(() => (contest ? summariseContest(contest) : null), [contest]);

  if (!contest) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-dim">ტურნირი იტვირთება…</p>
      </div>
    );
  }

  const totalSeconds = contest.durationMinutes * 60;
  const progressPercent = Math.min(100, (elapsed / totalSeconds) * 100);
  const urgent = remaining <= 300 && remaining > 0;

  const setStatus = async (problem: ContestProblem, status: ContestProblemStatus) => {
    await contestsRepo.updateProblem(contest.id, problem.id, {
      status,
      // Stamp the moment of the first status change as the time spent so far.
      seconds: problem.seconds || elapsed,
      attempts: status === 'not_attempted' ? problem.attempts : Math.max(1, problem.attempts),
    });
  };

  const bumpAttempts = async (problem: ContestProblem, delta: number) => {
    await contestsRepo.updateProblem(contest.id, problem.id, {
      attempts: Math.max(0, problem.attempts + delta),
    });
  };

  const pause = async () => {
    await contestsRepo.update(contest.id, {
      status: 'planned',
      elapsedSeconds: elapsed,
      startedAt: null,
    });
    toast('ტურნირი დაპაუზდა', { detail: 'საათი გაჩერდა. გააგრძელე, როცა მზად იქნები.' });
  };

  const resume = async () => {
    await contestsRepo.update(contest.id, { status: 'running', startedAt: Date.now() });
  };

  const finish = async () => {
    const ok = await confirm({
      title: 'დავასრულოთ ტურნირი?',
      message:
        'საათი გაჩერდება და გაიხსნება განხილვა. ამოუხსნელი ამოცანები დაემატება დასამუშავებელ სიას.',
      confirmLabel: 'დასრულება',
    });
    if (!ok) return;

    const finalElapsed = contestElapsed(contest);
    await contestsRepo.update(contest.id, {
      status: 'finished',
      endedAt: Date.now(),
      elapsedSeconds: finalElapsed,
      startedAt: null,
    });

    // The contest itself is focused study time.
    await sessionsRepo.log(finalElapsed, {
      kind: 'contest',
      date: contest.date || todayKey(),
      label: contest.name,
      contestId: contest.id,
      startedAt: Date.now() - finalElapsed * 1000,
    });

    const added = await upsolveRepo.syncFromContest({
      ...contest,
      status: 'finished',
      elapsedSeconds: finalElapsed,
    });

    toast('ტურნირი დასრულდა', {
      tone: 'success',
      detail: added > 0 ? `${added} problem${added === 1 ? '' : 's'} added to the upsolve queue.` : undefined,
    });
    navigate(`/contest/${contest.id}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      {/* ------------------------------ Clock ------------------------------- */}
      <Card className={clsx('mb-4 overflow-hidden', urgent && 'border-warning/50')}>
        <div className="px-5 pt-5 pb-4 text-center">
          <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">{contest.name}</p>
          <p
            className={clsx(
              'nums mt-2 font-mono text-5xl font-semibold tabular-nums sm:text-6xl',
              expired ? 'text-negative' : urgent ? 'text-warning' : 'text-text',
            )}
          >
            {formatClockDuration(remaining)}
          </p>
          <p className="mt-1.5 text-xs text-dim">
            {expired ? 'დრო ამოიწურა' : 'დარჩა'} · გავიდა {formatClockDuration(elapsed)},{' '}
            {contest.durationMinutes}m
          </p>
        </div>

        <div className="h-1 w-full bg-surface-3">
          <div
            className={clsx(
              'h-full transition-[width] duration-1000',
              expired ? 'bg-negative' : urgent ? 'bg-warning' : 'bg-accent',
            )}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border px-5 py-3.5">
          {contest.status === 'running' ? (
            <Button variant="secondary" icon="pause" onClick={() => void pause()}>
              პაუზა
            </Button>
          ) : (
            <Button variant="primary" icon="play" onClick={() => void resume()}>
              გაგრძელება
            </Button>
          )}
          <Button variant="primary" icon="checkCircle" onClick={() => void finish()}>
            ტურნირის დასრულება
          </Button>
          <Button variant="ghost" onClick={() => navigate(`/contest/${contest.id}`)}>
            გასვლა დაუსრულებლად
          </Button>
        </div>
      </Card>

      {/* ---------------------------- Problems ------------------------------ */}
      <div className="space-y-2">
        {contest.problems.map((problem) => {
          const expanded = expandedId === problem.id;
          return (
            <Card key={problem.id}>
              <div className="flex items-center gap-3 p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-2 font-mono text-sm font-semibold">
                  {problem.label}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : problem.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-sm text-text">
                    {problem.title || <span className="text-dim">უსათაურო — შეეხე სათაურის დასამატებლად</span>}
                  </p>
                  {problem.attempts > 0 && (
                    <p className="nums mt-0.5 text-xs text-dim">
                      {problem.attempts} attempt{problem.attempts === 1 ? '' : 's'}
                    </p>
                  )}
                </button>

                <div className="flex shrink-0 gap-1">
                  {CONTEST_PROBLEM_STATUSES.map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => void setStatus(problem, status)}
                      title={CONTEST_PROBLEM_STATUS_LABELS[status]}
                      aria-label={`${problem.label}: ${CONTEST_PROBLEM_STATUS_LABELS[status]}`}
                      aria-pressed={problem.status === status}
                      className={clsx(
                        'flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-semibold transition-colors',
                        problem.status === status
                          ? STATUS_STYLE[status]
                          : 'border-border bg-surface text-dim hover:border-border-strong',
                      )}
                    >
                      {status === 'not_attempted'
                        ? '–'
                        : status === 'attempted'
                          ? '…'
                          : status === 'partial'
                            ? '½'
                            : '✓'}
                    </button>
                  ))}
                </div>
              </div>

              {expanded && (
                <div className="animate-in space-y-3 border-t border-border p-3.5">
                  <Input
                    value={problem.title}
                    onChange={(e) => void contestsRepo.updateProblem(contest.id, problem.id, { title: e.target.value })}
                    placeholder="ამოცანის სათაური"
                  />
                  <Input
                    value={problem.url}
                    onChange={(e) => void contestsRepo.updateProblem(contest.id, problem.id, { url: e.target.value })}
                    placeholder="ბმული"
                    inputMode="url"
                  />
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-dim">მცდელობები</span>
                      <Button size="sm" variant="secondary" icon="minus" iconOnly aria-label="ნაკლები მცდელობა" onClick={() => void bumpAttempts(problem, -1)} />
                      <span className="nums w-6 text-center text-sm font-medium">{problem.attempts}</span>
                      <Button size="sm" variant="secondary" icon="plus" iconOnly aria-label="მეტი მცდელობა" onClick={() => void bumpAttempts(problem, 1)} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-dim">ქულები</span>
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={problem.points ?? ''}
                        onChange={(e) =>
                          void contestsRepo.updateProblem(contest.id, problem.id, {
                            points: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="!h-8 w-20"
                        placeholder="—"
                      />
                    </div>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {summary && (
        <p className="mt-4 text-center text-xs text-dim">
          {summary.solved} solved · {summary.partial} partial · {summary.attempted} attempted ·{' '}
          {summary.untouched} untouched
        </p>
      )}

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-dim">
        <Icon name="shield" size={13} />
        აქ ყველაფერი შეხებისთანავე ინახება. ჩანართის დახურვა ტურნირს არ დაკარგავს.
      </p>
    </div>
  );
}
