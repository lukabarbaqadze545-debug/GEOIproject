/**
 * Daily plan.
 *
 * One screen per calendar day: plan at the top, tasks in the middle,
 * end-of-day reflection at the bottom, and planned-vs-actual throughout.
 * Every field autosaves — there is no Save button to forget.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  Input,
  Progress,
  Select,
  Stat,
  Textarea,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useAnalyticsCorpus, useDailyGoal } from '@/state/queries';
import { useSettings } from '@/state/SettingsProvider';
import { useTimerContext, useTimerTick } from '@/state/TimerProvider';
import { dailyRepo, sessionsRepo } from '@/db/repositories';
import { makeTask } from '@/domain/factories';
import { computeDayProgress } from '@/analytics/stats';
import {
  PRIORITIES,
  type DailyGoal,
  type DailyReflection,
  type DailyTask,
  type Priority,
} from '@/domain/types';
import { addDays, formatDateLong, isValidDateKey, relativeDayLabel, todayKey } from '@/lib/date';
import { formatClockDuration, formatDuration, parseDuration } from '@/lib/time';
import { DayHistory } from './DayHistory';
import { ProblemForm } from '@/features/problems/ProblemForm';

const REFLECTION_PROMPTS: { key: keyof DailyReflection; label: string; placeholder: string }[] = [
  { key: 'learned', label: 'What did I learn?', placeholder: 'A concept, a technique, a pattern…' },
  { key: 'difficult', label: 'What was difficult?', placeholder: 'Where did you get stuck, and for how long?' },
  { key: 'improved', label: 'What did I improve?', placeholder: 'Something that was hard last week and is easier now.' },
  { key: 'mistakes', label: 'What mistakes did I make?', placeholder: 'Be specific — vague entries are useless later.' },
  { key: 'review', label: 'What should I review?', placeholder: 'What to revisit tomorrow or this weekend.' },
  { key: 'thoughts', label: 'Overall thoughts', placeholder: 'Anything else about today.' },
];

/** Debounced autosave: writes 600ms after typing stops. */
function useAutosave(goal: DailyGoal | undefined) {
  const timeout = useRef<number | undefined>(undefined);
  const pending = useRef<Partial<DailyGoal>>({});

  const flush = useCallback(() => {
    if (!goal || !Object.keys(pending.current).length) return;
    const patch = pending.current;
    pending.current = {};
    void dailyRepo.update(goal.id, patch);
  }, [goal]);

  const save = useCallback(
    (patch: Partial<DailyGoal>) => {
      pending.current = { ...pending.current, ...patch };
      window.clearTimeout(timeout.current);
      timeout.current = window.setTimeout(flush, 600);
    },
    [flush],
  );

  // Never lose a keystroke to a navigation or a closed tab.
  useEffect(() => {
    return () => {
      window.clearTimeout(timeout.current);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  return save;
}

export function DailyPage() {
  const params = useParams<{ date?: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { settings } = useSettings();
  const { startFor, current, elapsed, pause, start, stop } = useTimerContext();
  // Keeps the study-timer readout below live; see TimerProvider for why.
  useTimerTick();
  const corpus = useAnalyticsCorpus();

  const date = params.date && isValidDateKey(params.date) ? params.date : todayKey();
  const isToday = date === todayKey();

  const goal = useDailyGoal(date);
  const save = useAutosave(goal);

  const [local, setLocal] = useState<DailyGoal | null>(null);
  const [newTask, setNewTask] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [addingProblem, setAddingProblem] = useState(false);
  const [manualTime, setManualTime] = useState('');

  // `local` mirrors the record for responsive typing; the DB is the source of
  // truth and re-syncs whenever a different day is opened.
  useEffect(() => {
    setLocal(goal ?? null);
  }, [goal?.id, goal?.date]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = local ?? goal ?? null;

  const progress = useMemo(
    () => computeDayProgress(date, goal, corpus.sessions, corpus.problems),
    [date, goal, corpus.sessions, corpus.problems],
  );

  const dayProblems = corpus.problems.filter((p) => p.dateAttempted === date);
  const daySessions = corpus.sessions.filter((s) => s.date === date);

  // The free-study timer, shown whenever it holds unbanked time — including
  // while paused, so its minutes always have a reachable Stop button.
  const studyTimer =
    current && current.kind === 'study' && !current.problemId && !current.contestId ? current : null;

  const patch = (changes: Partial<DailyGoal>) => {
    setLocal((current) => (current ? { ...current, ...changes } : current));
    save(changes);
  };

  const createPlan = async () => {
    await dailyRepo.ensure(date, {
      targetStudyMinutes: settings.dailyStudyTargetMinutes,
      targetProblems: settings.dailyProblemTarget,
    });
  };

  const addTask = async () => {
    if (!newTask.trim() || !view) return;
    const tasks = [...view.tasks, makeTask({ text: newTask.trim() })];
    patch({ tasks });
    setNewTask('');
  };

  const updateTask = (taskId: string, changes: Partial<DailyTask>) => {
    if (!view) return;
    patch({ tasks: view.tasks.map((t) => (t.id === taskId ? { ...t, ...changes } : t)) });
  };

  const removeTask = async (task: DailyTask) => {
    if (!view) return;
    const ok = await confirm({
      title: 'Remove this task?',
      message: task.text,
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    patch({ tasks: view.tasks.filter((t) => t.id !== task.id) });
  };

  const toggleTopic = (topicId: string) => {
    if (!view) return;
    const has = view.topicIds.includes(topicId);
    patch({
      topicIds: has ? view.topicIds.filter((id) => id !== topicId) : [...view.topicIds, topicId],
    });
  };

  const logManualTime = async () => {
    const seconds = parseDuration(manualTime);
    if (seconds === null || seconds <= 0) {
      toast('Could not read that duration', { tone: 'error', detail: 'Try 45, 1h30 or 1:30.' });
      return;
    }
    await sessionsRepo.log(seconds, {
      kind: 'study',
      date,
      label: view?.title || 'Manual entry',
      topicId: view?.topicIds[0] ?? null,
      manual: true,
    });
    setManualTime('');
    toast('Study time added', { tone: 'success', detail: `${formatDuration(seconds)} recorded for ${date}.` });
  };

  const closeDay = async () => {
    if (!view) return;
    const ok = await confirm({
      title: view.closedAt ? 'Reopen this day?' : 'Close out this day?',
      message: view.closedAt
        ? 'You will be able to edit the plan and reflection again.'
        : 'Marks the day as reviewed. You can still edit everything afterwards.',
      confirmLabel: view.closedAt ? 'Reopen' : 'Close day',
    });
    if (!ok) return;
    patch({ closedAt: view.closedAt ? null : Date.now() });
    toast(view.closedAt ? 'Day reopened' : 'Day closed');
  };

  const startStudy = async () => {
    await startFor({
      kind: 'study',
      label: view?.title || `Training · ${date}`,
      topicId: view?.topicIds[0] ?? null,
    });
  };

  const stopStudy = async () => {
    if (!studyTimer) return;
    const banked = await stop(studyTimer.id);
    toast(banked > 0 ? 'Session saved' : 'Timer discarded', {
      tone: banked > 0 ? 'success' : 'info',
      detail:
        banked > 0
          ? `${formatDuration(banked)} recorded for ${studyTimer.startedDate || date}.`
          : 'Too short to record.',
    });
  };

  const groupedTopics = corpus.topics.reduce<Record<string, typeof corpus.topics>>((acc, topic) => {
    (acc[topic.category] ??= []).push(topic);
    return acc;
  }, {});

  return (
    <>
      <PageHeader
        title={relativeDayLabel(date)}
        description={formatDateLong(date)}
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon="chevronLeft"
              iconOnly
              aria-label="Previous day"
              onClick={() => navigate(`/daily/${addDays(date, -1)}`)}
            />
            {!isToday && (
              <Button variant="ghost" size="sm" onClick={() => navigate('/daily')}>
                Today
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              icon="chevronRight"
              iconOnly
              aria-label="Next day"
              onClick={() => navigate(`/daily/${addDays(date, 1)}`)}
            />
            <Button
              variant={showHistory ? 'secondary' : 'ghost'}
              icon="calendar"
              onClick={() => setShowHistory((v) => !v)}
            >
              History
            </Button>
          </>
        }
      />

      {showHistory && (
        <DayHistory
          className="mb-4"
          selected={date}
          goals={corpus.dailyGoals}
          sessions={corpus.sessions}
          problems={corpus.problems}
          onSelect={(next) => navigate(`/daily/${next}`)}
        />
      )}

      {!view ? (
        <Card>
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-dim">
              <Icon name="calendar" size={20} />
            </div>
            <p className="text-sm font-medium">No plan for {relativeDayLabel(date).toLowerCase()}</p>
            <p className="mt-1.5 max-w-md text-sm text-dim">
              Write down what you intend to study, how long for, and how many problems you will solve.
              You can fill in the reflection at the end of the day.
            </p>
            <Button className="mt-4" variant="primary" icon="plus" onClick={() => void createPlan()}>
              Create plan for this day
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            {/* --------------------------- The plan --------------------------- */}
            <Card>
              <CardHeader
                title="Plan"
                icon="target"
                action={
                  view.closedAt ? (
                    <Badge tone="positive" icon="check">
                      Closed
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Autosaved</Badge>
                  )
                }
              />
              <CardBody className="space-y-4">
                <Field label="Title">
                  <Input
                    value={view.title}
                    onChange={(e) => patch({ title: e.target.value })}
                    placeholder="e.g. Day 2 — Conditions and loops"
                  />
                </Field>

                <Field label="Training goal" hint="What should be true at the end of the day?">
                  <Textarea
                    rows={2}
                    value={view.goal}
                    onChange={(e) => patch({ goal: e.target.value })}
                    placeholder="Translate a statement into correct control flow on the first try."
                  />
                </Field>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="Study target" hint="minutes">
                    <Input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={view.targetStudyMinutes}
                      onChange={(e) => patch({ targetStudyMinutes: Math.max(0, Number(e.target.value)) })}
                    />
                  </Field>
                  <Field label="Problem target">
                    <Input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={view.targetProblems}
                      onChange={(e) => patch({ targetProblems: Math.max(0, Number(e.target.value)) })}
                    />
                  </Field>
                  <Field label="Estimated time" hint="minutes">
                    <Input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={view.estimatedMinutes}
                      onChange={(e) => patch({ estimatedMinutes: Math.max(0, Number(e.target.value)) })}
                    />
                  </Field>
                  <Field label="Priority">
                    <Select
                      value={view.priority}
                      onChange={(e) => patch({ priority: e.target.value as Priority })}
                    >
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority[0]!.toUpperCase() + priority.slice(1)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                <Field label="Topics" hint="Tap to select the topics you will work on today.">
                  <div className="space-y-2.5">
                    {Object.entries(groupedTopics).map(([category, list]) => (
                      <div key={category}>
                        <p className="mb-1.5 text-[11px] tracking-wider text-dim uppercase">{category}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {list.map((topic) => {
                            const selected = view.topicIds.includes(topic.id);
                            return (
                              <button
                                key={topic.id}
                                type="button"
                                onClick={() => toggleTopic(topic.id)}
                                className={`rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                                  selected
                                    ? 'border-accent bg-accent-soft text-accent'
                                    : 'border-border bg-surface-2 text-muted hover:border-border-strong hover:text-text'
                                }`}
                              >
                                {topic.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    {!corpus.topics.length && (
                      <p className="text-sm text-dim">No topics yet — add them in the Topics section.</p>
                    )}
                  </div>
                </Field>

                <Field label="Notes">
                  <Textarea
                    rows={2}
                    value={view.notes}
                    onChange={(e) => patch({ notes: e.target.value })}
                    placeholder="Anything to remember about today."
                  />
                </Field>
              </CardBody>
            </Card>

            {/* ---------------------------- Tasks ----------------------------- */}
            <Card>
              <CardHeader
                title="Tasks"
                icon="listCheck"
                subtitle={
                  view.tasks.length
                    ? `${view.tasks.filter((t) => t.done).length} of ${view.tasks.length} complete`
                    : 'Break the day into concrete steps'
                }
              />
              <CardBody>
                {view.tasks.length > 0 && (
                  <>
                    <Progress value={progress.taskPercent} className="mb-3" />
                    <ul className="mb-3 space-y-0.5">
                      {view.tasks.map((task) => (
                        <li
                          key={task.id}
                          className="group flex items-start gap-2.5 rounded-lg px-1 py-1.5 hover:bg-surface-2"
                        >
                          <button
                            type="button"
                            aria-label={task.done ? 'Mark as not done' : 'Mark as done'}
                            onClick={() =>
                              updateTask(task.id, { done: !task.done, completedAt: task.done ? null : Date.now() })
                            }
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                              task.done
                                ? 'border-accent bg-accent text-accent-contrast'
                                : 'border-border-strong hover:border-accent'
                            }`}
                          >
                            {task.done && <Icon name="check" size={11} strokeWidth={3} />}
                          </button>
                          <input
                            value={task.text}
                            onChange={(e) => updateTask(task.id, { text: e.target.value })}
                            className={`min-w-0 flex-1 bg-transparent text-sm focus:outline-none ${
                              task.done ? 'text-dim line-through' : 'text-text'
                            }`}
                          />
                          <input
                            type="number"
                            min={0}
                            value={task.estimatedMinutes || ''}
                            onChange={(e) =>
                              updateTask(task.id, { estimatedMinutes: Math.max(0, Number(e.target.value)) })
                            }
                            placeholder="—"
                            aria-label="Estimated minutes"
                            className="nums w-12 shrink-0 rounded bg-transparent text-right text-xs text-dim focus:bg-surface-3 focus:outline-none"
                          />
                          <span className="shrink-0 text-xs text-dim">m</span>
                          <button
                            type="button"
                            aria-label="Remove task"
                            onClick={() => void removeTask(task)}
                            className="shrink-0 rounded p-1 text-dim opacity-0 transition-opacity group-hover:opacity-100 hover:text-negative focus:opacity-100"
                          >
                            <Icon name="x" size={13} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                <div className="flex gap-2">
                  <Input
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void addTask();
                    }}
                    placeholder="Add a task…"
                  />
                  <Button variant="secondary" icon="plus" onClick={() => void addTask()} disabled={!newTask.trim()}>
                    Add
                  </Button>
                </div>
              </CardBody>
            </Card>

            {/* -------------------------- Reflection --------------------------- */}
            <Card>
              <CardHeader
                title="End of day"
                icon="edit"
                subtitle="Written honestly, this is the most valuable part of the day."
              />
              <CardBody className="space-y-3.5">
                {REFLECTION_PROMPTS.map((prompt) => (
                  <Field key={prompt.key} label={prompt.label}>
                    <Textarea
                      rows={2}
                      value={view.reflection[prompt.key]}
                      onChange={(e) =>
                        patch({ reflection: { ...view.reflection, [prompt.key]: e.target.value } })
                      }
                      placeholder={prompt.placeholder}
                    />
                  </Field>
                ))}
                <div className="flex justify-end pt-1">
                  <Button
                    variant={view.closedAt ? 'ghost' : 'secondary'}
                    icon={view.closedAt ? 'refresh' : 'checkCircle'}
                    onClick={() => void closeDay()}
                  >
                    {view.closedAt ? 'Reopen day' : 'Close out this day'}
                  </Button>
                </div>
              </CardBody>
            </Card>
          </div>

          {/* --------------------------- Actual vs plan ------------------------ */}
          <div className="space-y-4">
            <Card>
              <CardHeader title="Planned vs actual" icon="chart" />
              <CardBody className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-[13px] text-muted">Study time</span>
                    <span className="nums text-[13px] font-medium">
                      {formatDuration(progress.focusedSeconds)}
                      <span className="text-dim"> / {formatDuration(progress.targetSeconds)}</span>
                    </span>
                  </div>
                  <Progress value={progress.studyPercent} />
                </div>

                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-[13px] text-muted">Problems solved</span>
                    <span className="nums text-[13px] font-medium">
                      {progress.problemsSolved}
                      <span className="text-dim"> / {progress.targetProblems}</span>
                    </span>
                  </div>
                  <Progress value={progress.problemPercent} tone="info" />
                </div>

                <div>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-[13px] text-muted">Tasks</span>
                    <span className="nums text-[13px] font-medium">
                      {progress.tasksDone}
                      <span className="text-dim"> / {progress.tasksTotal}</span>
                    </span>
                  </div>
                  <Progress value={progress.taskPercent} tone="violet" />
                </div>

                <div className="border-t border-border pt-4">
                  <Stat
                    label="Goal completion"
                    value={progress.overallPercent === null ? '—' : `${Math.round(progress.overallPercent)}%`}
                    hint="Average of the targets you actually set"
                    tone="accent"
                  />
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Log time" icon="clock" />
              <CardBody className="space-y-3">
                {studyTimer ? (
                  <div className="rounded-lg border border-border bg-surface-2 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-semibold tracking-wider uppercase ${
                          studyTimer.running ? 'text-accent' : 'text-warning'
                        }`}
                      >
                        {studyTimer.running ? 'Running' : 'Paused'}
                      </span>
                      <span
                        className={`nums font-mono text-lg font-semibold tabular-nums ${
                          studyTimer.running ? 'text-accent' : 'text-warning'
                        }`}
                      >
                        {formatClockDuration(elapsed(studyTimer))}
                      </span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={studyTimer.running ? 'pause' : 'play'}
                        className="flex-1"
                        onClick={() =>
                          void (studyTimer.running ? pause(studyTimer.id) : start(studyTimer.id))
                        }
                      >
                        {studyTimer.running ? 'Pause' : 'Resume'}
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        icon="stop"
                        className="flex-1"
                        onClick={() => void stopStudy()}
                      >
                        Stop &amp; save
                      </Button>
                    </div>
                  </div>
                ) : (
                  isToday && (
                    <Button block variant="primary" icon="play" onClick={() => void startStudy()}>
                      Start study timer
                    </Button>
                  )
                )}
                <div className="flex gap-2">
                  <Input
                    value={manualTime}
                    onChange={(e) => setManualTime(e.target.value)}
                    placeholder="45"
                    inputMode="numeric"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void logManualTime();
                    }}
                  />
                  <Button variant="secondary" onClick={() => void logManualTime()} disabled={!manualTime.trim()}>
                    Add
                  </Button>
                </div>
                <p className="text-xs text-dim">
                  Minutes, or <span className="font-mono">1h30</span>. Use this when you studied away from
                  the app.
                </p>

                {daySessions.length > 0 && (
                  <ul className="space-y-1.5 border-t border-border pt-3">
                    {daySessions.map((session) => (
                      <li key={session.id} className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="min-w-0 truncate text-muted">
                          {session.label || session.kind}
                          {session.manual && <span className="ml-1 text-dim">(manual)</span>}
                        </span>
                        <span className="nums shrink-0 font-medium">{formatDuration(session.seconds)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Problems today"
                icon="list"
                action={
                  <Button size="sm" variant="ghost" icon="plus" iconOnly aria-label="Log a problem" onClick={() => setAddingProblem(true)} />
                }
              />
              <CardBody>
                {dayProblems.length === 0 ? (
                  <p className="text-sm text-dim">
                    None logged yet.{' '}
                    <button
                      type="button"
                      className="text-accent hover:underline"
                      onClick={() => setAddingProblem(true)}
                    >
                      Log one
                    </button>
                    .
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {dayProblems.map((problem) => (
                      <li key={problem.id} className="flex items-start justify-between gap-2">
                        <span className="min-w-0 truncate text-[13px] text-text">{problem.title}</span>
                        <Badge
                          tone={
                            problem.result === 'solved_independently'
                              ? 'positive'
                              : problem.result === 'unsolved'
                                ? 'neutral'
                                : 'info'
                          }
                        >
                          {problem.result === 'solved_independently'
                            ? 'Alone'
                            : problem.result === 'solved_with_hint'
                              ? 'Hint'
                              : problem.result === 'solved_after_editorial'
                                ? 'Editorial'
                                : problem.result === 'retry_later'
                                  ? 'Retry'
                                  : 'Unsolved'}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      )}

      <ProblemForm
        open={addingProblem}
        onClose={() => setAddingProblem(false)}
        topics={corpus.topics}
        defaults={{ dateAttempted: date, topicId: view?.topicIds[0] ?? null }}
      />
    </>
  );
}
