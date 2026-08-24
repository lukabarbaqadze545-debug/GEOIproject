/**
 * Contest review.
 *
 * Opens automatically after finishing. Shows what happened, lets the numbers
 * be corrected afterwards (self-reported scores are often entered later), and
 * turns the unsolved problems into an upsolve queue and — when you want it —
 * into real Problem records so the time counts toward your statistics.
 */
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  Input,
  Select,
  Stat,
  Textarea,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useAnalyticsCorpus, useContest } from '@/state/queries';
import { contestsRepo, sessionsRepo, upsolveRepo } from '@/db/repositories';
import { summariseContest } from './contestLogic';
import { ContestSetup } from './ContestSetup';
import { MistakeForm } from '@/features/mistakes/MistakeForm';
import {
  CONTEST_PROBLEM_STATUSES,
  CONTEST_PROBLEM_STATUS_LABELS,
  type ContestProblemStatus,
} from '@/domain/types';
import { formatClockDuration, formatDuration } from '@/lib/time';
import { formatDateLong, todayKey } from '@/lib/date';
import type { BadgeTone } from '@/components/ui/primitives';

const STATUS_TONE: Record<ContestProblemStatus, BadgeTone> = {
  not_attempted: 'neutral',
  attempted: 'warning',
  partial: 'info',
  solved: 'positive',
};

export function ContestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const contest = useContest(id);
  const corpus = useAnalyticsCorpus();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [addingMistake, setAddingMistake] = useState(false);

  const summary = useMemo(() => (contest ? summariseContest(contest) : null), [contest]);
  const upsolveItems = useMemo(
    () => corpus.upsolve.filter((u) => u.contestId === id),
    [corpus.upsolve, id],
  );
  const contestMistakes = useMemo(
    () => corpus.mistakes.filter((m) => m.contestId === id),
    [corpus.mistakes, id],
  );

  if (!contest || !summary) {
    return (
      <Card>
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-dim">ტურნირი ვერ მოიძებნა.</p>
          <Button className="mt-4" variant="secondary" onClick={() => navigate('/contest')}>
            ტურნირებში დაბრუნება
          </Button>
        </div>
      </Card>
    );
  }

  const start = async () => {
    const running = await contestsRepo.running();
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

  const rebuildQueue = async () => {
    const added = await upsolveRepo.syncFromContest(contest);
    toast(
      added > 0 ? `${added} ამოცანა დაემატა დასამუშავებელ სიას` : 'სია უკვე განახლებულია',
      { tone: added > 0 ? 'success' : 'info' },
    );
  };

  const remove = async () => {
    const ok = await confirm({
      title: 'წავშალოთ ეს ტურნირი?',
      message: `"${contest.name}", its recorded results and its upsolve entries will be removed permanently.`,
      confirmLabel: 'წაშლა',
      tone: 'danger',
    });
    if (!ok) return;
    await Promise.all(upsolveItems.map((item) => upsolveRepo.remove(item.id)));
    await contestsRepo.remove(contest.id);
    toast('ტურნირი წაიშალა');
    navigate('/contest');
  };

  const logAsSession = async () => {
    const seconds = contest.elapsedSeconds;
    if (seconds < 60) {
      toast('ტურნირის დრო არ დაფიქსირებულა', { tone: 'error' });
      return;
    }
    await sessionsRepo.log(seconds, {
      kind: 'contest',
      date: contest.date,
      label: contest.name,
      contestId: contest.id,
      manual: true,
    });
    toast('ტურნირის დრო ჩაიწერა', { tone: 'success', detail: formatDuration(seconds) });
  };

  return (
    <>
      <PageHeader
        title={contest.name}
        description={`${formatDateLong(contest.date)} · ${contest.durationMinutes} minutes${contest.source ? ` · ${contest.source}` : ''}`}
        actions={
          <>
            <Button variant="ghost" icon="chevronLeft" onClick={() => navigate('/contest')}>
              ყველა ტურნირი
            </Button>
            {contest.status !== 'finished' && (
              <Button variant="primary" icon="play" onClick={() => void start()}>
                {contest.status === 'running' ? 'ტურნირში დაბრუნება' : 'ტურნირის დაწყება'}
              </Button>
            )}
            <Button variant="secondary" icon="edit" onClick={() => setEditing(true)}>
              რედაქტირება
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader
              title="შედეგი"
              icon="trophy"
              subtitle={
                contest.status === 'finished'
                  ? 'დასრულებული'
                  : contest.status === 'running'
                    ? 'მიმდინარეობს'
                    : 'ჯერ არ დაწყებულა'
              }
            />
            <CardBody>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Stat label="ამოხსნილი" value={`${summary.solved} / ${summary.totalProblems}`} tone="accent" />
                <Stat label="ნაცადი" value={summary.attempted + summary.partial} hint={`${summary.partial} ნაწილობრივ`} />
                <Stat label="დახარჯული დრო" value={formatClockDuration(contest.elapsedSeconds)} />
                <Stat
                  label="ქულა"
                  value={
                    summary.score === null
                      ? '—'
                      : summary.maxScore !== null
                        ? `${summary.score} / ${summary.maxScore}`
                        : String(summary.score)
                  }
                />
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="თითო ამოცანაზე" icon="list" subtitle="შეასწორე ის, რაც აჩქარებით შეიყვანე." />
            <CardBody className="space-y-2">
              {contest.problems.map((problem) => (
                <div
                  key={problem.id}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-2 p-2.5"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface font-mono text-sm font-semibold">
                    {problem.label}
                  </span>
                  <div className="min-w-0 flex-1">
                    <input
                      value={problem.title}
                      onChange={(e) =>
                        void contestsRepo.updateProblem(contest.id, problem.id, { title: e.target.value })
                      }
                      placeholder="უსათაურო"
                      className="w-full bg-transparent text-sm text-text placeholder:text-dim focus:outline-none"
                    />
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-dim">
                      <span className="nums">{problem.attempts} attempts</span>
                      {problem.seconds > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="nums">{formatDuration(problem.seconds)}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Select
                    value={problem.status}
                    onChange={(e) =>
                      void contestsRepo.updateProblem(contest.id, problem.id, {
                        status: e.target.value as ContestProblemStatus,
                      })
                    }
                    className="!h-8 w-32 shrink-0 text-xs"
                    aria-label={`Status for problem ${problem.label}`}
                  >
                    {CONTEST_PROBLEM_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {CONTEST_PROBLEM_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </Select>
                  <Badge tone={STATUS_TONE[problem.status]} className="shrink-0">
                    {CONTEST_PROBLEM_STATUS_LABELS[problem.status]}
                  </Badge>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="განხილვა"
              icon="edit"
              subtitle="რა არ გამოვიდა და რა გააკეთო სხვანაირად. დაწერე ახლა, სანამ ახსოვს."
            />
            <CardBody className="space-y-3">
              <Field label="ტურნირის განხილვა">
                <Textarea
                  rows={5}
                  value={contest.review}
                  onChange={(e) => void contestsRepo.update(contest.id, { review: e.target.value })}
                  placeholder={
                    'სად წავიდა დრო? რომელი ამოცანა უნდა გაგეხსნა უფრო ადრე? რა წაიკითხე არასწორად?'
                  }
                />
              </Field>
              <Field label="ჩანაწერები">
                <Textarea
                  rows={2}
                  value={contest.notes}
                  onChange={(e) => void contestsRepo.update(contest.id, { notes: e.target.value })}
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" icon="plus" onClick={() => setAddingMistake(true)}>
                  ამ ტურნირიდან შეცდომის ჩაწერა
                </Button>
                {contest.status === 'finished' && (
                  <Button size="sm" variant="ghost" icon="clock" onClick={() => void logAsSession()}>
                    ტურნირის დროის ხელახლა ჩაწერა
                  </Button>
                )}
              </div>

              {contestMistakes.length > 0 && (
                <ul className="space-y-1.5 border-t border-border pt-3">
                  {contestMistakes.map((mistake) => (
                    <li key={mistake.id} className="flex items-start gap-2 text-[13px]">
                      <Icon name="alert" size={13} className="mt-0.5 shrink-0 text-warning" />
                      <span className="min-w-0 flex-1 text-muted">{mistake.description}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader
              title="ქულა"
              icon="target"
              subtitle="შენ თვითონ შეიყვანე — აპლიკაცია არასოდეს ვარაუდობს."
            />
            <CardBody>
              <div className="grid grid-cols-2 gap-3">
                <Field label="შენი ქულა">
                  <Input
                    type="number"
                    inputMode="numeric"
                    value={contest.score ?? ''}
                    onChange={(e) =>
                      void contestsRepo.update(contest.id, {
                        score: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="—"
                  />
                </Field>
                <Field label="მაქს. ქულა">
                  <Input
                    type="number"
                    inputMode="numeric"
                    value={contest.maxScore ?? ''}
                    onChange={(e) =>
                      void contestsRepo.update(contest.id, {
                        maxScore: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="—"
                  />
                </Field>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="დასამუშავებელი ამოცანები"
              icon="bookmark"
              subtitle={`${upsolveItems.filter((u) => !u.done).length} open`}
              action={
                <Button size="sm" variant="ghost" icon="refresh" iconOnly aria-label="სიის ხელახლა აგება" onClick={() => void rebuildQueue()} />
              }
            />
            <CardBody>
              {upsolveItems.length === 0 ? (
                <p className="text-sm text-dim">
                  {summary.unfinished.length
                    ? 'ჯერ არ აგებულა — დააჭირე ხელახლა აგებას, რომ ამოუხსნელი ამოცანები დაემატოს.'
                    : 'ყველაფერი ამოხსნილია. დასამუშავებელი არაფერია.'}
                </p>
              ) : (
                <ul className="space-y-2">
                  {upsolveItems.map((item) => (
                    <li key={item.id} className="flex items-start gap-2.5">
                      <button
                        type="button"
                        aria-label={item.done ? 'მონიშნე შეუსრულებლად' : 'მონიშნე შესრულებულად'}
                        onClick={() => void upsolveRepo.setDone(item.id, !item.done)}
                        className={clsx(
                          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                          item.done
                            ? 'border-accent bg-accent text-accent-contrast'
                            : 'border-border-strong hover:border-accent',
                        )}
                      >
                        {item.done && <Icon name="check" size={11} strokeWidth={3} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={clsx('text-[13px]', item.done ? 'text-dim line-through' : 'text-text')}>
                          <span className="font-mono">{item.problemLabel}</span>
                          {item.title ? ` · ${item.title}` : ''}
                        </p>
                        <p className="text-xs text-dim">{item.reason}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardBody className="pt-4">
              <Button
                block
                variant="ghost"
                icon="trash"
                className="text-dim hover:text-negative"
                onClick={() => void remove()}
              >
                ტურნირის წაშლა
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>

      <ContestSetup
        open={editing}
        contest={contest}
        topics={corpus.topics}
        onClose={() => setEditing(false)}
      />
      <MistakeForm
        open={addingMistake}
        onClose={() => setAddingMistake(false)}
        topics={corpus.topics}
        problems={corpus.problems}
        defaults={{ contestId: contest.id, date: contest.date, category: 'time_management' }}
      />
    </>
  );
}
