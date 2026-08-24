/**
 * Contests and the upsolve queue.
 *
 * The queue is the important half: a contest you never upsolve teaches you
 * about a quarter of what it could. Completing an item can create a real
 * Problem record so the work counts toward your statistics.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Segmented,
  Stat,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useAnalyticsCorpus, useContests } from '@/state/queries';
import { contestsRepo, upsolveRepo } from '@/db/repositories';
import { ContestSetup } from './ContestSetup';
import { ProblemForm } from '@/features/problems/ProblemForm';
import { summariseContest } from './contestLogic';
import { formatDateMedium, todayKey } from '@/lib/date';
import { formatClockDuration } from '@/lib/time';
import type { Contest, Problem, UpsolveItem } from '@/domain/types';
import type { BadgeTone } from '@/components/ui/primitives';

const STATUS_TONE: Record<Contest['status'], BadgeTone> = {
  planned: 'neutral',
  running: 'warning',
  finished: 'positive',
};

export function ContestListPage() {
  const contests = useContests();
  const corpus = useAnalyticsCorpus();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<'contests' | 'upsolve'>('contests');
  const [upsolveTarget, setUpsolveTarget] = useState<UpsolveItem | null>(null);

  const openUpsolve = useMemo(() => corpus.upsolve.filter((u) => !u.done), [corpus.upsolve]);
  const doneUpsolve = useMemo(() => corpus.upsolve.filter((u) => u.done), [corpus.upsolve]);

  const finished = contests.filter((c) => c.status === 'finished');
  const running = contests.find((c) => c.status === 'running');

  const startContest = async (contest: Contest) => {
    if (running && running.id !== contest.id) {
      const ok = await confirm({
        title: 'სხვა ტურნირი მიმდინარეობს',
        message: `"${running.name}" is in progress. Starting this one will pause it.`,
        confirmLabel: 'სხვის დაპაუზება და დაწყება',
      });
      if (!ok) return;
      await contestsRepo.update(running.id, { status: 'planned', startedAt: null });
    }
    await contestsRepo.update(contest.id, {
      status: 'running',
      startedAt: Date.now(),
      date: contest.date || todayKey(),
    });
    navigate(`/contest/${contest.id}/run`);
  };

  const completeUpsolve = (item: UpsolveItem) => setUpsolveTarget(item);

  const onUpsolveProblemSaved = async (problem: Problem) => {
    if (!upsolveTarget) return;
    await upsolveRepo.setDone(upsolveTarget.id, true, problem.id);
    setUpsolveTarget(null);
    toast('დამუშავება დასრულდა', { tone: 'success', detail: 'ამოცანა დაემატა შენს აღრიცხვას.' });
  };

  return (
    <>
      <PageHeader
        title="ტურნირი"
        description="დროზე გათვლილი ვარჯიში, შემდეგ კი განხილვა და დასამუშავებელი ამოცანები, რაც ამ დროს ღირებულს ხდის."
        actions={
          <>
            {running && (
              <Button variant="secondary" icon="play" onClick={() => navigate(`/contest/${running.id}/run`)}>
                მიმდინარე ტურნირში დაბრუნება
              </Button>
            )}
            <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
              ახალი ტურნირი
            </Button>
          </>
        }
        toolbar={
          <Segmented
            value={tab}
            onChange={setTab}
            ariaLabel="ტურნირის ხედი"
            options={[
              { value: 'contests', label: `Contests (${contests.length})`, icon: 'trophy' },
              { value: 'upsolve', label: `Upsolve queue (${openUpsolve.length})`, icon: 'bookmark' },
            ]}
          />
        }
      />

      {tab === 'contests' ? (
        <>
          {finished.length > 0 && (
            <Card className="mb-4">
              <CardBody className="pt-4">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Stat label="დასრულებული ტურნირები" value={finished.length} tone="accent" />
                  <Stat
                    label="ამოხსნილი ამოცანები"
                    value={finished.reduce((sum, c) => sum + summariseContest(c).solved, 0)}
                  />
                  <Stat
                    label="ტურნირებში გატარებული დრო"
                    value={formatClockDuration(finished.reduce((sum, c) => sum + c.elapsedSeconds, 0))}
                  />
                  <Stat label="დასამუშავებელი" value={openUpsolve.length} tone={openUpsolve.length ? 'warning' : 'neutral'} />
                </div>
              </CardBody>
            </Card>
          )}

          {contests.length === 0 ? (
            <Card>
              <EmptyState
                icon="trophy"
                title="ტურნირები ჯერ არ არის"
                description="დროზე გათვლილი ტურნირი ნამდვილი ზეწოლის ქვეშ ორ საათში იმაზე მეტს გეტყვის, ვიდრე კვირეული მშვიდი ვარჯიში. მოაწყვე ერთი — ოთხი ამოცანა და 90 წუთიც კი საკმარისია."
                action={
                  <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                    შექმენი პირველი ტურნირი
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="space-y-2">
              {contests.map((contest) => {
                const summary = summariseContest(contest);
                return (
                  <Card key={contest.id}>
                    <div className="flex flex-wrap items-center gap-3 p-3.5 sm:p-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/contest/${contest.id}`)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-[15px] font-medium text-text">{contest.name}</span>
                          <Badge tone={STATUS_TONE[contest.status]}>{contest.status}</Badge>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-dim">
                          <span>{formatDateMedium(contest.date)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{contest.durationMinutes}m</span>
                          <span aria-hidden="true">·</span>
                          <span className="nums">
                            {summary.solved}/{summary.totalProblems} solved
                          </span>
                          {summary.score !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="nums">
                                {summary.score}
                                {summary.maxScore !== null ? `/${summary.maxScore}` : ''} pts
                              </span>
                            </>
                          )}
                        </p>
                      </button>

                      <div className="flex shrink-0 gap-1.5">
                        {contest.status === 'running' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            icon="play"
                            onClick={() => navigate(`/contest/${contest.id}/run`)}
                          >
                            გაგრძელება
                          </Button>
                        ) : contest.status === 'planned' ? (
                          <Button size="sm" variant="primary" icon="play" onClick={() => void startContest(contest)}>
                            დაწყება
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            icon="report"
                            onClick={() => navigate(`/contest/${contest.id}`)}
                          >
                            განხილვა
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {corpus.upsolve.length === 0 ? (
            <Card>
              <EmptyState
                icon="bookmark"
                title="დასამუშავებელი სია ცარიელია"
                description="როცა ტურნირს დაასრულებ, ყოველი ამოუხსნელი ამოცანა აქ მოხვდება. სწორედ ამ სიაზე მუშაობაშია ტურნირის ღირებულების უდიდესი ნაწილი."
              />
            </Card>
          ) : (
            <div className="space-y-4">
              <Card>
                <CardHeader
                  title="გადაუჭრელი"
                  icon="bookmark"
                  subtitle={`${openUpsolve.length} problem${openUpsolve.length === 1 ? '' : 's'} waiting`}
                />
                <CardBody>
                  {openUpsolve.length === 0 ? (
                    <p className="flex items-center gap-2 text-sm text-positive">
                      <Icon name="checkCircle" size={15} />
                      ტურნირის ყველა ამოცანა დამუშავებულია. სწორედ ეს იყო მიზანი.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {openUpsolve.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface-2 p-3"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface font-mono text-sm font-semibold">
                            {item.problemLabel}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-text">{item.title || 'უსათაურო ამოცანა'}</p>
                            <p className="truncate text-xs text-dim">
                              {item.contestName} · {item.reason}
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-1.5">
                            {item.url && (
                              <Button
                                size="sm"
                                variant="ghost"
                                icon="external"
                                iconOnly
                                aria-label="ამოცანის გახსნა"
                                onClick={() => window.open(item.url, '_blank', 'noopener,noreferrer')}
                              />
                            )}
                            <Button size="sm" variant="secondary" icon="check" onClick={() => completeUpsolve(item)}>
                              დამუშავებული
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>

              {doneUpsolve.length > 0 && (
                <Card>
                  <CardHeader title="დასრულებული" icon="checkCircle" subtitle={`${doneUpsolve.length} დასრულდა`} />
                  <CardBody>
                    <ul className="space-y-1.5">
                      {doneUpsolve.map((item) => (
                        <li key={item.id} className="flex items-center gap-2.5 text-[13px]">
                          <button
                            type="button"
                            aria-label="მონიშნე შეუსრულებლად"
                            onClick={() => void upsolveRepo.setDone(item.id, false)}
                            className={clsx(
                              'flex h-4 w-4 shrink-0 items-center justify-center rounded border border-accent bg-accent text-accent-contrast',
                            )}
                          >
                            <Icon name="check" size={11} strokeWidth={3} />
                          </button>
                          <span className="min-w-0 flex-1 truncate text-dim line-through">
                            <span className="font-mono">{item.problemLabel}</span>
                            {item.title ? ` · ${item.title}` : ''} — {item.contestName}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </CardBody>
                </Card>
              )}
            </div>
          )}
        </>
      )}

      <ContestSetup
        open={creating}
        topics={corpus.topics}
        onClose={() => setCreating(false)}
        onSaved={(contest) => navigate(`/contest/${contest.id}`)}
      />

      <ProblemForm
        open={upsolveTarget !== null}
        onClose={() => setUpsolveTarget(null)}
        topics={corpus.topics}
        onSaved={(problem) => void onUpsolveProblemSaved(problem)}
        defaults={
          upsolveTarget
            ? {
                title: upsolveTarget.title || `${upsolveTarget.contestName} ${upsolveTarget.problemLabel}`,
                url: upsolveTarget.url,
                topicId: upsolveTarget.topicId,
                contestId: upsolveTarget.contestId,
                result: 'solved_after_editorial',
                notes: `Upsolved from ${upsolveTarget.contestName}. ${upsolveTarget.reason}`,
              }
            : undefined
        }
      />
    </>
  );
}
