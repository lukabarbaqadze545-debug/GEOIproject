/**
 * Statistics engine.
 *
 * Everything here is a pure function over arrays of records. No Dexie, no
 * React — which is what makes the numbers testable and what stops two screens
 * from disagreeing about "how many problems did I solve this week".
 *
 * Two conventions worth knowing:
 *  - A *rate* is a fraction in 0..1, or `null` when the denominator is zero.
 *    Never 0 — "no data" and "zero percent" are different claims.
 *  - Focused time comes only from `StudySession` rows, never from problem
 *    `timeSpentSeconds`, so the same minute is never counted twice.
 */
import {
  DIFFICULTY_WEIGHT,
  MISTAKE_CATEGORIES,
  MISTAKE_CATEGORY_LABELS,
  SOLVED_RESULTS,
  type Contest,
  type DailyGoal,
  type DateKey,
  type DayBucket,
  type ID,
  type Mistake,
  type MistakeCount,
  type PeriodStats,
  type Problem,
  type ReportKind,
  type ResultBreakdown,
  type StudySession,
  type Topic,
  type TopicUsage,
  type UpsolveItem,
} from '@/domain/types';
import { addDays, eachDay, isInRange } from '@/lib/date';

const rate = (value: number, total: number): number | null => (total > 0 ? value / total : null);

export function inRange<T extends { date: DateKey }>(rows: T[], start: DateKey, end: DateKey): T[] {
  return rows.filter((r) => isInRange(r.date, start, end));
}

export function problemsInRange(problems: Problem[], start: DateKey, end: DateKey): Problem[] {
  return problems.filter((p) => isInRange(p.dateAttempted, start, end));
}

/** Result mix plus the four rates the whole app reports on. */
export function computeResultBreakdown(problems: Problem[]): ResultBreakdown {
  let solvedIndependently = 0;
  let solvedWithHint = 0;
  let solvedAfterEditorial = 0;
  let unsolved = 0;
  let retryLater = 0;

  for (const p of problems) {
    switch (p.result) {
      case 'solved_independently':
        solvedIndependently += 1;
        break;
      case 'solved_with_hint':
        solvedWithHint += 1;
        break;
      case 'solved_after_editorial':
        solvedAfterEditorial += 1;
        break;
      case 'unsolved':
        unsolved += 1;
        break;
      case 'retry_later':
        retryLater += 1;
        break;
    }
  }

  const attempted = problems.length;
  const solvedTotal = solvedIndependently + solvedWithHint + solvedAfterEditorial;

  return {
    attempted,
    solvedIndependently,
    solvedWithHint,
    solvedAfterEditorial,
    unsolved,
    retryLater,
    solvedTotal,
    independentRate: rate(solvedIndependently, attempted),
    hintRate: rate(solvedWithHint, attempted),
    editorialRate: rate(solvedAfterEditorial, attempted),
    unsolvedRate: rate(unsolved + retryLater, attempted),
    solveRate: rate(solvedTotal, attempted),
  };
}

export function totalFocusedSeconds(sessions: StudySession[]): number {
  return sessions.reduce((sum, s) => sum + Math.max(0, s.seconds), 0);
}

/**
 * Mean time per *solved* problem. Problems with no recorded time are excluded
 * rather than counted as zero — an untimed solve says nothing about speed.
 */
export function averageSolveSeconds(problems: Problem[]): number | null {
  const timed = problems.filter(
    (p) => SOLVED_RESULTS.includes(p.result) && p.timeSpentSeconds > 0,
  );
  if (!timed.length) return null;
  return timed.reduce((sum, p) => sum + p.timeSpentSeconds, 0) / timed.length;
}

/** Mean difficulty on the 1..5 scale over attempted problems. */
export function averageDifficulty(problems: Problem[]): number | null {
  if (!problems.length) return null;
  const sum = problems.reduce((acc, p) => acc + (DIFFICULTY_WEIGHT[p.difficulty] ?? 0), 0);
  return sum / problems.length;
}

/**
 * Per-topic activity. Only topics with something recorded appear; a topic you
 * merely read about does not become a statistic.
 */
export function computeTopicUsage(
  topics: Topic[],
  problems: Problem[],
  sessions: StudySession[],
  mistakes: Mistake[],
): TopicUsage[] {
  const byId = new Map<ID, TopicUsage>();
  const ensure = (topicId: ID): TopicUsage => {
    let usage = byId.get(topicId);
    if (!usage) {
      const topic = topics.find((t) => t.id === topicId);
      usage = {
        topicId,
        name: topic?.name ?? 'Unknown topic',
        category: topic?.category ?? '',
        problems: 0,
        solvedIndependently: 0,
        seconds: 0,
        mistakes: 0,
      };
      byId.set(topicId, usage);
    }
    return usage;
  };

  for (const p of problems) {
    if (!p.topicId) continue;
    const usage = ensure(p.topicId);
    usage.problems += 1;
    if (p.result === 'solved_independently') usage.solvedIndependently += 1;
  }
  for (const s of sessions) {
    if (!s.topicId) continue;
    ensure(s.topicId).seconds += Math.max(0, s.seconds);
  }
  for (const m of mistakes) {
    if (!m.topicId) continue;
    ensure(m.topicId).mistakes += 1;
  }

  return [...byId.values()].sort(
    (a, b) => b.problems - a.problems || b.seconds - a.seconds || a.name.localeCompare(b.name),
  );
}

/**
 * "Most practiced" ranks by problems attempted first, because problem count is
 * always recorded while a study session may be logged without a topic.
 */
export function mostPracticedTopicId(usage: TopicUsage[]): ID | null {
  const ranked = [...usage].sort((a, b) => b.problems - a.problems || b.seconds - a.seconds);
  const top = ranked[0];
  if (!top || (top.problems === 0 && top.seconds === 0)) return null;
  return top.topicId;
}

/** Mistake tallies, descending. Categories with zero occurrences are dropped. */
export function computeMistakeCounts(mistakes: Mistake[]): MistakeCount[] {
  const counts = new Map<string, number>();
  for (const m of mistakes) counts.set(m.category, (counts.get(m.category) ?? 0) + 1);
  return MISTAKE_CATEGORIES.filter((c) => (counts.get(c) ?? 0) > 0)
    .map((category) => ({
      category,
      label: MISTAKE_CATEGORY_LABELS[category],
      count: counts.get(category) ?? 0,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/**
 * Mistakes that happen often enough to be a pattern rather than a bad day.
 * The default threshold of 3 is deliberately low for a beginner's first weeks
 * but high enough that one bad contest does not invent a "weakness".
 */
export function recurringMistakes(counts: MistakeCount[], threshold = 3): MistakeCount[] {
  return counts.filter((c) => c.count >= threshold);
}

/** One bucket per calendar day in the range, including empty days. */
export function computeDayBuckets(
  start: DateKey,
  end: DateKey,
  sessions: StudySession[],
  problems: Problem[],
): DayBucket[] {
  const days = eachDay(start, end);
  const buckets = new Map<DateKey, DayBucket>(
    days.map((date) => [date, { date, seconds: 0, problems: 0, solvedIndependently: 0 }]),
  );
  for (const s of sessions) {
    const bucket = buckets.get(s.date);
    if (bucket) bucket.seconds += Math.max(0, s.seconds);
  }
  for (const p of problems) {
    const bucket = buckets.get(p.dateAttempted);
    if (!bucket) continue;
    bucket.problems += 1;
    if (p.result === 'solved_independently') bucket.solvedIndependently += 1;
  }
  return days.map((d) => buckets.get(d)!);
}

export interface PeriodInput {
  periodKey: string;
  kind: ReportKind | 'range';
  start: DateKey;
  end: DateKey;
  problems: Problem[];
  sessions: StudySession[];
  mistakes: Mistake[];
  contests: Contest[];
  dailyGoals: DailyGoal[];
  topics: Topic[];
  upsolve: UpsolveItem[];
}

/**
 * The single aggregate every report, dashboard card and comparison reads from.
 * Callers may pass unfiltered collections — the range filter happens here so
 * no screen can accidentally use a different window than another.
 */
export function computePeriodStats(input: PeriodInput): PeriodStats {
  const { start, end } = input;

  const problems = problemsInRange(input.problems, start, end);
  const sessions = inRange(input.sessions, start, end);
  const mistakes = inRange(input.mistakes, start, end);
  const contests = inRange(input.contests, start, end);
  const goals = inRange(input.dailyGoals, start, end);

  const contestIds = new Set(contests.map((c) => c.id));
  const upsolve = input.upsolve.filter((u) => u.contestId && contestIds.has(u.contestId));

  const results = computeResultBreakdown(problems);
  const topics = computeTopicUsage(input.topics, problems, sessions, mistakes);
  const mistakeCounts = computeMistakeCounts(mistakes);
  const days = computeDayBuckets(start, end, sessions, problems);

  const tasks = goals.flatMap((g) => g.tasks);

  return {
    periodKey: input.periodKey,
    kind: input.kind,
    start,
    end,
    focusedSeconds: totalFocusedSeconds(sessions),
    sessionCount: sessions.length,
    results,
    averageSolveSeconds: averageSolveSeconds(problems),
    averageDifficulty: averageDifficulty(problems),
    contestsStarted: contests.filter((c) => c.status !== 'planned').length,
    contestsFinished: contests.filter((c) => c.status === 'finished').length,
    contestProblemsSolved: contests.reduce(
      (sum, c) => sum + c.problems.filter((p) => p.status === 'solved').length,
      0,
    ),
    topics,
    mostPracticedTopicId: mostPracticedTopicId(topics),
    mistakes: mistakeCounts,
    mistakeTotal: mistakes.length,
    unresolvedMistakes: mistakes.filter((m) => !m.resolved).length,
    days,
    activeDays: days.filter((d) => d.seconds > 0 || d.problems > 0).length,
    // Period-scoped: problems *attempted in this window* still flagged for revision.
    revisionRemaining: problems.filter((p) => p.needsRevision && p.revisionDoneAt === null).length,
    upsolveRemaining: upsolve.filter((u) => !u.done).length,
    tasksPlanned: tasks.length,
    tasksCompleted: tasks.filter((t) => t.done).length,
    targetStudyMinutes: goals.reduce((sum, g) => sum + g.targetStudyMinutes, 0),
    targetProblems: goals.reduce((sum, g) => sum + g.targetProblems, 0),
  };
}

/* ------------------------------------------------------------------ */
/* Day-level helpers used by the dashboard and the daily screen        */
/* ------------------------------------------------------------------ */

export interface DayProgress {
  date: DateKey;
  focusedSeconds: number;
  targetSeconds: number;
  studyPercent: number | null;
  problemsAttempted: number;
  problemsSolved: number;
  targetProblems: number;
  problemPercent: number | null;
  tasksTotal: number;
  tasksDone: number;
  taskPercent: number | null;
  /** Mean of the three sub-goals that were actually set for the day. */
  overallPercent: number | null;
}

export function computeDayProgress(
  date: DateKey,
  goal: DailyGoal | undefined,
  sessions: StudySession[],
  problems: Problem[],
): DayProgress {
  const daySessions = sessions.filter((s) => s.date === date);
  const dayProblems = problems.filter((p) => p.dateAttempted === date);
  const focusedSeconds = totalFocusedSeconds(daySessions);
  const targetSeconds = (goal?.targetStudyMinutes ?? 0) * 60;
  const targetProblems = goal?.targetProblems ?? 0;
  const solved = dayProblems.filter((p) => SOLVED_RESULTS.includes(p.result)).length;
  const tasks = goal?.tasks ?? [];
  const tasksDone = tasks.filter((t) => t.done).length;

  const studyPercent = targetSeconds > 0 ? (focusedSeconds / targetSeconds) * 100 : null;
  const problemPercent = targetProblems > 0 ? (solved / targetProblems) * 100 : null;
  const taskPercent = tasks.length > 0 ? (tasksDone / tasks.length) * 100 : null;

  const parts = [studyPercent, problemPercent, taskPercent].filter(
    (v): v is number => v !== null,
  );
  const overallPercent = parts.length
    ? parts.reduce((a, b) => a + Math.min(100, b), 0) / parts.length
    : null;

  return {
    date,
    focusedSeconds,
    targetSeconds,
    studyPercent,
    problemsAttempted: dayProblems.length,
    problemsSolved: solved,
    targetProblems,
    problemPercent,
    tasksTotal: tasks.length,
    tasksDone,
    taskPercent,
    overallPercent,
  };
}

/**
 * Consecutive days with recorded activity, counting back from today. A day
 * that has not happened yet does not break the streak: if today is still
 * empty, the count runs from yesterday.
 */
export function computeStreak(days: DayBucket[], today: DateKey): number {
  const active = new Set(days.filter((d) => d.seconds > 0 || d.problems > 0).map((d) => d.date));
  if (!active.size) return 0;

  let cursor = active.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (active.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
