/**
 * Dashboard.
 *
 * Answers one question on open: what am I supposed to do today? Today's plan
 * comes first, the week's real numbers come second, and the backlog that is
 * easy to forget (revision, upsolve, unresolved mistakes) comes third.
 *
 * There is no XP, no streak confetti and no badge. The one streak number shown
 * is literal: consecutive days with recorded activity.
 */
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, Progress, Stat } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { DailyBars, ResultMix, Ring } from '@/components/charts/Charts';
import { useAnalyticsCorpus, useDailyGoal } from '@/state/queries';
import { useSettings } from '@/state/SettingsProvider';
import { useTimerContext } from '@/state/TimerProvider';
import { dailyRepo } from '@/db/repositories';
import { computeDayProgress, computePeriodStats, computeStreak } from '@/analytics/stats';
import { buildInsights } from '@/analytics/compare';
import {
  addDays,
  addWeeks,
  currentWeekKey,
  formatDateLong,
  todayKey,
  weekRange,
} from '@/lib/date';
import { formatDuration, formatHours } from '@/lib/time';
import { ProblemForm } from '@/features/problems/ProblemForm';
import { WeekOneSetup } from '@/features/dashboard/WeekOneSetup';

export function DashboardPage() {
  const today = todayKey();
  const corpus = useAnalyticsCorpus();
  const goal = useDailyGoal(today);
  const { settings } = useSettings();
  // `current`, not `active`: a paused timer is still in progress, and the
  // timer strip already offers Resume/Stop for it — offering "Start Training"
  // alongside would imply a second, separate session.
  const { startFor, current } = useTimerContext();
  const navigate = useNavigate();
  const [addingProblem, setAddingProblem] = useState(false);

  const weekKey = currentWeekKey();
  const range = weekRange(weekKey);
  const previousRange = weekRange(addWeeks(weekKey, -1));

  const weekStats = useMemo(
    () => computePeriodStats({ periodKey: weekKey, kind: 'weekly', ...range, ...corpus }),
    [weekKey, range, corpus],
  );

  const previousStats = useMemo(
    () =>
      computePeriodStats({
        periodKey: addWeeks(weekKey, -1),
        kind: 'weekly',
        ...previousRange,
        ...corpus,
      }),
    [weekKey, previousRange, corpus],
  );

  const insights = useMemo(
    () => buildInsights(weekStats, previousStats, corpus.topics, 'week').slice(0, 3),
    [weekStats, previousStats, corpus.topics],
  );

  const progress = useMemo(
    () => computeDayProgress(today, goal, corpus.sessions, corpus.problems),
    [today, goal, corpus.sessions, corpus.problems],
  );

  const streak = useMemo(() => {
    // A 60-day window is plenty to measure a current streak.
    const start = addDays(today, -60);
    const stats = computePeriodStats({
      periodKey: 'streak',
      kind: 'range',
      start,
      end: today,
      ...corpus,
    });
    return computeStreak(stats.days, today);
  }, [today, corpus]);

  const todayTopics = (goal?.topicIds ?? [])
    .map((id) => corpus.topics.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const openTasks = (goal?.tasks ?? []).filter((t) => !t.done);
  const doneTasks = (goal?.tasks ?? []).filter((t) => t.done);

  const revisionBacklog = corpus.problems.filter((p) => p.needsRevision && p.revisionDoneAt === null);
  const upsolveBacklog = corpus.upsolve.filter((u) => !u.done);
  const unresolvedMistakes = corpus.mistakes.filter((m) => !m.resolved);
  const yesterdayMistakes = corpus.mistakes.filter((m) => m.date === addDays(today, -1));

  const hasAnyData =
    corpus.problems.length > 0 || corpus.sessions.length > 0 || corpus.dailyGoals.length > 0;

  const startTraining = async () => {
    // Start a general study timer tagged with today's first topic, then take
    // the user to the plan they are meant to be working through.
    await startFor({
      kind: 'study',
      label: goal?.title || `Training · ${formatDateLong(today)}`,
      topicId: todayTopics[0]?.id ?? null,
    });
    navigate('/daily');
  };

  const ensureToday = async () => {
    await dailyRepo.ensure(today, {
      targetStudyMinutes: settings.dailyStudyTargetMinutes,
      targetProblems: settings.dailyProblemTarget,
    });
    navigate('/daily');
  };

  return (
    <>
      <PageHeader
        title={settings.displayName ? `მოგესალმები, ${settings.displayName}` : 'მთავარი'}
        description={formatDateLong(today)}
        actions={
          <>
            <Button variant="ghost" icon="plus" onClick={() => setAddingProblem(true)}>
              ამოცანის დამატება
            </Button>
            {!current && (
              <Button variant="primary" icon="play" onClick={() => void startTraining()}>
                ვარჯიშის დაწყება
              </Button>
            )}
          </>
        }
      />

      {!hasAnyData && <WeekOneSetup className="mb-4" />}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* ------------------------------- Today ------------------------------ */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="დღეს"
            icon="target"
            subtitle={goal?.title || (goal ? 'უსათაურო გეგმა' : 'დღევანდელი გეგმა ჯერ არ არის')}
            action={
              <Button size="sm" variant="ghost" iconRight="arrowRight" onClick={() => navigate('/daily')}>
                გახსნა
              </Button>
            }
          />
          <CardBody>
            {!goal ? (
              <EmptyState
                icon="calendar"
                title="დღევანდელი გეგმა არ არის"
                description="დაისახე სწავლის მიზანი, აირჩიე თემები, რომლებზეც იმუშავებ, და ჩამოწერე დავალებები. დაწერილგეგმიანი დღე ორად ღირს."
                action={
                  <Button variant="primary" icon="plus" onClick={() => void ensureToday()}>
                    დღის დაგეგმვა
                  </Button>
                }
              />
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-5">
                  <Ring percent={progress.overallPercent} size={68} label={
                    progress.overallPercent === null ? '—' : `${Math.round(progress.overallPercent)}%`
                  } />
                  <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-3">
                    <Stat
                      label="ფოკუსი დღეს"
                      value={formatDuration(progress.focusedSeconds)}
                      hint={
                        progress.targetSeconds
                          ? `${formatDuration(progress.targetSeconds)} მიზნიდან`
                          : 'მიზანი დასახული არ არის'
                      }
                      tone="accent"
                    />
                    <Stat
                      label="ამოხსნილი ამოცანები"
                      value={`${progress.problemsSolved}${progress.targetProblems ? ` / ${progress.targetProblems}` : ''}`}
                      hint={`${progress.problemsAttempted} ნაცადი`}
                    />
                    <Stat
                      label="დავალებები"
                      value={`${progress.tasksDone} / ${progress.tasksTotal}`}
                      hint={openTasks.length ? `${openTasks.length} remaining` : 'all done'}
                    />
                  </div>
                </div>

                {goal.goal && (
                  <p className="rounded-lg border border-border bg-surface-2 px-3.5 py-2.5 text-sm text-muted">
                    {goal.goal}
                  </p>
                )}

                {todayTopics.length > 0 && (
                  <div>
                    <p className="mb-2 text-[11px] font-semibold tracking-wider text-dim uppercase">
                      დღევანდელი თემები
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {todayTopics.map((topic) => (
                        <Badge key={topic.id} tone="accent">
                          {topic.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {goal.tasks.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">
                        დარჩენილი დავალებები
                      </p>
                      <span className="text-xs text-dim">
                        {doneTasks.length} of {goal.tasks.length} done
                      </span>
                    </div>
                    <Progress value={progress.taskPercent} className="mb-3" />
                    <ul className="space-y-1">
                      {(openTasks.length ? openTasks : doneTasks).slice(0, 6).map((task) => (
                        <li key={task.id} className="flex items-start gap-2.5 py-1">
                          <button
                            type="button"
                            aria-label={task.done ? 'მონიშნე შეუსრულებლად' : 'მონიშნე შესრულებულად'}
                            onClick={() => void dailyRepo.toggleTask(goal.id, task.id, !task.done)}
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                              task.done
                                ? 'border-accent bg-accent text-accent-contrast'
                                : 'border-border-strong hover:border-accent'
                            }`}
                          >
                            {task.done && <Icon name="check" size={11} strokeWidth={3} />}
                          </button>
                          <span
                            className={`min-w-0 flex-1 text-sm ${task.done ? 'text-dim line-through' : 'text-text'}`}
                          >
                            {task.text}
                          </span>
                          {task.estimatedMinutes > 0 && (
                            <span className="nums shrink-0 text-xs text-dim">{task.estimatedMinutes}m</span>
                          )}
                        </li>
                      ))}
                    </ul>
                    {openTasks.length === 0 && goal.tasks.length > 0 && (
                      <p className="mt-2 flex items-center gap-1.5 text-sm text-positive">
                        <Icon name="checkCircle" size={14} />
                        დღევანდელი ყველა დავალება შესრულებულია.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  {!current && (
                    <Button variant="primary" icon="play" onClick={() => void startTraining()}>
                      ვარჯიშის დაწყება
                    </Button>
                  )}
                  <Button variant="secondary" icon="plus" onClick={() => setAddingProblem(true)}>
                    ამოცანის დამატება
                  </Button>
                  <Button variant="ghost" icon="edit" onClick={() => navigate('/daily')}>
                    გეგმის რედაქტირება
                  </Button>
                </div>
              </div>
            )}
          </CardBody>
        </Card>

        {/* --------------------------- Week at a glance ------------------------ */}
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="ეს კვირა"
              icon="chart"
              subtitle={`${range.start} → ${range.end}`}
              action={
                <Link
                  to="/analytics"
                  className="rounded p-1 text-dim transition-colors hover:text-text"
                  aria-label="ანალიტიკის გახსნა"
                >
                  <Icon name="arrowRight" size={15} />
                </Link>
              }
            />
            <CardBody>
              <div className="grid grid-cols-2 gap-4">
                <Stat
                  label="ფოკუსირებული საათები"
                  value={formatHours(weekStats.focusedSeconds)}
                  hint={`${weekStats.activeDays} active day${weekStats.activeDays === 1 ? '' : 's'}`}
                  tone="accent"
                />
                <Stat
                  label="ნაცადი"
                  value={weekStats.results.attempted}
                  hint={
                    settings.weeklyProblemTarget > 0
                      ? `of ${settings.weeklyProblemTarget} weekly goal`
                      : `${weekStats.results.solvedTotal} solved`
                  }
                />
                <Stat label="დამოუკიდებლად ამოხსნილი" value={weekStats.results.solvedIndependently} />
                <Stat
                  label="ტურნირები"
                  value={weekStats.contestsFinished}
                  hint={streak > 0 ? `${streak}-day streak` : undefined}
                />
              </div>

              {settings.weeklyProblemTarget > 0 && (
                <div className="mt-4">
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-[13px] text-muted">კვირის ამოცანების მიზანი</span>
                    <span className="nums text-[13px] font-medium">
                      {weekStats.results.attempted}
                      <span className="text-dim"> / {settings.weeklyProblemTarget}</span>
                    </span>
                  </div>
                  <Progress
                    value={(weekStats.results.attempted / settings.weeklyProblemTarget) * 100}
                    label="კვირის ამოცანების მიზანი"
                  />
                </div>
              )}

              <div className="mt-4">
                <DailyBars
                  days={weekStats.days}
                  targetSeconds={settings.dailyStudyTargetMinutes * 60}
                  height={110}
                />
              </div>

              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2.5 text-[11px] font-semibold tracking-wider text-dim uppercase">
                  შედეგების განაწილება
                </p>
                <ResultMix results={weekStats.results} />
              </div>
            </CardBody>
          </Card>
        </div>
      </div>

      {/* ------------------------------ Backlog ------------------------------- */}
      {(revisionBacklog.length > 0 ||
        upsolveBacklog.length > 0 ||
        unresolvedMistakes.length > 0 ||
        yesterdayMistakes.length > 0) && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {yesterdayMistakes.length > 0 && (
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">
                გუშინდელი შეცდომები
              </p>
              <p className="nums mt-1 text-2xl font-semibold text-warning">{yesterdayMistakes.length}</p>
              <p className="mt-1 text-xs text-dim">გადახედე მათ დღის დაწყებამდე.</p>
              <Link
                to="/mistakes"
                className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
              >
                შეცდომების ჟურნალის გახსნა <Icon name="arrowRight" size={13} />
              </Link>
            </Card>
          )}
          {revisionBacklog.length > 0 && (
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">გასამეორებელი</p>
              <p className="nums mt-1 text-2xl font-semibold">{revisionBacklog.length}</p>
              <p className="mt-1 text-xs text-dim">ამოცანები, რომლებსაც უნდა დაუბრუნდე.</p>
              <Link
                to="/problems?"
                className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
              >
                Open problems <Icon name="arrowRight" size={13} />
              </Link>
            </Card>
          )}
          {upsolveBacklog.length > 0 && (
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">დასამუშავებელი ამოცანები</p>
              <p className="nums mt-1 text-2xl font-semibold">{upsolveBacklog.length}</p>
              <p className="mt-1 text-xs text-dim">ტურნირის ამოუხსნელი ამოცანები.</p>
              <Link
                to="/contest"
                className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
              >
                Open contests <Icon name="arrowRight" size={13} />
              </Link>
            </Card>
          )}
          {unresolvedMistakes.length > 0 && (
            <Card className="p-4">
              <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">გადაუჭრელი შეცდომები</p>
              <p className="nums mt-1 text-2xl font-semibold">{unresolvedMistakes.length}</p>
              <p className="mt-1 text-xs text-dim">ჯერ არ არის მონიშნული გააზრებულად.</p>
              <Link
                to="/mistakes"
                className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline"
              >
                შეცდომების ჟურნალის გახსნა <Icon name="arrowRight" size={13} />
              </Link>
            </Card>
          )}
        </div>
      )}

      {/* ----------------------------- Observations --------------------------- */}
      {insights.length > 0 && (
        <Card className="mt-4">
          <CardHeader
            title="რას ამბობს მონაცემები"
            icon="sparkles"
            subtitle="მხოლოდ ის დასკვნები, რასაც შენი ჩანაწერები ნამდვილად ადასტურებს."
          />
          <CardBody className="space-y-2.5">
            {insights.map((insight) => (
              <div key={insight.id} className="flex items-start gap-2.5">
                <Icon
                  name={insight.tone === 'positive' ? 'arrowUp' : insight.tone === 'negative' ? 'arrowDown' : 'info'}
                  size={15}
                  className={`mt-0.5 shrink-0 ${
                    insight.tone === 'positive'
                      ? 'text-positive'
                      : insight.tone === 'negative'
                        ? 'text-negative'
                        : 'text-dim'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm text-text">{insight.text}</p>
                  <p className="mt-0.5 text-xs text-dim">{insight.evidence}</p>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      <ProblemForm open={addingProblem} onClose={() => setAddingProblem(false)} topics={corpus.topics} />
    </>
  );
}
