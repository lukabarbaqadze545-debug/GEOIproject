import { describe, expect, it } from 'vitest';
import {
  averageDifficulty,
  averageSolveSeconds,
  computeDayBuckets,
  computeDayProgress,
  computeMistakeCounts,
  computePeriodStats,
  computeResultBreakdown,
  computeStreak,
  computeTopicUsage,
  mostPracticedTopicId,
  recurringMistakes,
  totalFocusedSeconds,
} from './stats';
import { contest, dailyGoal, mistake, problem, session, topic } from '@/test/factories';
import { makeTask } from '@/domain/factories';

const WEEK = { start: '2026-08-17', end: '2026-08-23' };

describe('computeResultBreakdown', () => {
  it('counts each result category', () => {
    const r = computeResultBreakdown([
      problem('2026-08-17', 'solved_independently'),
      problem('2026-08-17', 'solved_independently'),
      problem('2026-08-18', 'solved_with_hint'),
      problem('2026-08-19', 'solved_after_editorial'),
      problem('2026-08-20', 'unsolved'),
      problem('2026-08-21', 'retry_later'),
    ]);
    expect(r.attempted).toBe(6);
    expect(r.solvedIndependently).toBe(2);
    expect(r.solvedWithHint).toBe(1);
    expect(r.solvedAfterEditorial).toBe(1);
    expect(r.unsolved).toBe(1);
    expect(r.retryLater).toBe(1);
    expect(r.solvedTotal).toBe(4);
  });

  it('computes the independent solve percentage', () => {
    const r = computeResultBreakdown([
      ...Array.from({ length: 3 }, () => problem('2026-08-17', 'solved_independently')),
      ...Array.from({ length: 2 }, () => problem('2026-08-17', 'solved_with_hint')),
      ...Array.from({ length: 5 }, () => problem('2026-08-17', 'unsolved')),
    ]);
    expect(r.independentRate).toBeCloseTo(0.3);
    expect(r.hintRate).toBeCloseTo(0.2);
    expect(r.unsolvedRate).toBeCloseTo(0.5);
    expect(r.solveRate).toBeCloseTo(0.5);
  });

  it('counts retry_later as not yet solved', () => {
    const r = computeResultBreakdown([
      problem('2026-08-17', 'solved_independently'),
      problem('2026-08-17', 'retry_later'),
    ]);
    expect(r.solvedTotal).toBe(1);
    expect(r.unsolvedRate).toBeCloseTo(0.5);
  });

  it('returns null rates rather than zero when nothing was attempted', () => {
    const r = computeResultBreakdown([]);
    expect(r.attempted).toBe(0);
    expect(r.independentRate).toBeNull();
    expect(r.unsolvedRate).toBeNull();
    expect(r.solveRate).toBeNull();
  });
});

describe('study time aggregation', () => {
  it('sums session seconds', () => {
    expect(totalFocusedSeconds([session('2026-08-17', 1800), session('2026-08-17', 3600)])).toBe(5400);
  });

  it('ignores negative durations from corrupt rows', () => {
    expect(totalFocusedSeconds([session('2026-08-17', 600), session('2026-08-17', -600)])).toBe(600);
  });

  it('returns zero for an empty period', () => {
    expect(totalFocusedSeconds([])).toBe(0);
  });
});

describe('averageSolveSeconds', () => {
  it('averages only solved problems that were actually timed', () => {
    const avg = averageSolveSeconds([
      problem('2026-08-17', 'solved_independently', { timeSpentSeconds: 600 }),
      problem('2026-08-17', 'solved_with_hint', { timeSpentSeconds: 1200 }),
      // Untimed solve must not drag the average toward zero.
      problem('2026-08-17', 'solved_independently', { timeSpentSeconds: 0 }),
      // Unsolved attempts are not "solve times".
      problem('2026-08-17', 'unsolved', { timeSpentSeconds: 5000 }),
    ]);
    expect(avg).toBe(900);
  });

  it('is null when nothing solved was timed', () => {
    expect(averageSolveSeconds([problem('2026-08-17', 'unsolved', { timeSpentSeconds: 100 })])).toBeNull();
    expect(averageSolveSeconds([])).toBeNull();
  });
});

describe('averageDifficulty', () => {
  it('averages the ordinal difficulty scale', () => {
    const avg = averageDifficulty([
      problem('2026-08-17', 'unsolved', { difficulty: 'very_easy' }), // 1
      problem('2026-08-17', 'unsolved', { difficulty: 'medium' }), // 3
      problem('2026-08-17', 'unsolved', { difficulty: 'very_hard' }), // 5
    ]);
    expect(avg).toBe(3);
    expect(averageDifficulty([])).toBeNull();
  });
});

describe('topic statistics', () => {
  const topics = [topic('Loops', 't1'), topic('Vector', 't2')];

  it('aggregates problems, time and mistakes per topic', () => {
    const usage = computeTopicUsage(
      topics,
      [
        problem('2026-08-17', 'solved_independently', { topicId: 't1' }),
        problem('2026-08-17', 'solved_with_hint', { topicId: 't1' }),
        problem('2026-08-18', 'unsolved', { topicId: 't2' }),
        problem('2026-08-18', 'unsolved', { topicId: null }),
      ],
      [session('2026-08-17', 3600, { topicId: 't1' }), session('2026-08-18', 1800, { topicId: 't2' })],
      [mistake('2026-08-17', 'indexing_error', { topicId: 't1' })],
    );

    expect(usage).toHaveLength(2);
    const loops = usage.find((u) => u.topicId === 't1')!;
    expect(loops.problems).toBe(2);
    expect(loops.solvedIndependently).toBe(1);
    expect(loops.seconds).toBe(3600);
    expect(loops.mistakes).toBe(1);
    // A problem with no topic is not attributed to any topic.
    expect(usage.reduce((s, u) => s + u.problems, 0)).toBe(3);
  });

  it('does not invent topics that have no recorded activity', () => {
    const usage = computeTopicUsage(topics, [], [], []);
    expect(usage).toEqual([]);
  });

  it('ranks the most practised topic by problem count', () => {
    const usage = computeTopicUsage(
      topics,
      [
        problem('2026-08-17', 'unsolved', { topicId: 't1' }),
        problem('2026-08-17', 'unsolved', { topicId: 't1' }),
        problem('2026-08-17', 'unsolved', { topicId: 't2' }),
      ],
      // t2 has far more time logged, but fewer problems.
      [session('2026-08-17', 20_000, { topicId: 't2' })],
      [],
    );
    expect(mostPracticedTopicId(usage)).toBe('t1');
    expect(mostPracticedTopicId([])).toBeNull();
  });
});

describe('mistake aggregation', () => {
  it('counts and sorts categories descending', () => {
    const counts = computeMistakeCounts([
      ...Array.from({ length: 8 }, () => mistake('2026-08-17', 'implementation_bug')),
      ...Array.from({ length: 11 }, () => mistake('2026-08-18', 'no_idea')),
      ...Array.from({ length: 6 }, () => mistake('2026-08-19', 'edge_case')),
      ...Array.from({ length: 4 }, () => mistake('2026-08-20', 'wrong_complexity')),
    ]);
    expect(counts.map((c) => [c.category, c.count])).toEqual([
      ['no_idea', 11],
      ['implementation_bug', 8],
      ['edge_case', 6],
      ['wrong_complexity', 4],
    ]);
    expect(counts[0]!.label).toBe('Could not find the idea');
  });

  it('omits categories with no occurrences', () => {
    const counts = computeMistakeCounts([mistake('2026-08-17', 'integer_overflow')]);
    expect(counts).toHaveLength(1);
  });

  it('flags only categories at or above the recurrence threshold', () => {
    const counts = computeMistakeCounts([
      ...Array.from({ length: 3 }, () => mistake('2026-08-17', 'edge_case')),
      ...Array.from({ length: 2 }, () => mistake('2026-08-17', 'debugging')),
    ]);
    const recurring = recurringMistakes(counts);
    expect(recurring.map((r) => r.category)).toEqual(['edge_case']);
  });

  it('returns nothing for an empty mistake book', () => {
    expect(computeMistakeCounts([])).toEqual([]);
    expect(recurringMistakes([])).toEqual([]);
  });
});

describe('day buckets', () => {
  it('creates one bucket per day including empty ones', () => {
    const buckets = computeDayBuckets(
      WEEK.start,
      WEEK.end,
      [session('2026-08-17', 3600), session('2026-08-17', 1800)],
      [problem('2026-08-17', 'solved_independently'), problem('2026-08-19', 'unsolved')],
    );
    expect(buckets).toHaveLength(7);
    expect(buckets[0]).toEqual({ date: '2026-08-17', seconds: 5400, problems: 1, solvedIndependently: 1 });
    expect(buckets[1]).toEqual({ date: '2026-08-18', seconds: 0, problems: 0, solvedIndependently: 0 });
    expect(buckets[2]!.problems).toBe(1);
  });

  it('ignores records outside the range', () => {
    const buckets = computeDayBuckets(WEEK.start, WEEK.end, [session('2026-09-01', 3600)], []);
    expect(buckets.reduce((s, b) => s + b.seconds, 0)).toBe(0);
  });
});

describe('computePeriodStats', () => {
  const topics = [topic('Loops', 't1'), topic('Vector', 't2')];

  const build = () =>
    computePeriodStats({
      periodKey: '2026-W34',
      kind: 'weekly',
      start: WEEK.start,
      end: WEEK.end,
      topics,
      problems: [
        problem('2026-08-17', 'solved_independently', { topicId: 't1', timeSpentSeconds: 900 }),
        problem('2026-08-18', 'solved_with_hint', { topicId: 't1', timeSpentSeconds: 1500 }),
        problem('2026-08-19', 'unsolved', { topicId: 't2', needsRevision: true }),
        // Outside the week — must be excluded.
        problem('2026-08-25', 'solved_independently', { topicId: 't1' }),
      ],
      sessions: [
        session('2026-08-17', 3600, { topicId: 't1' }),
        session('2026-08-18', 5400, { topicId: 't1' }),
        session('2026-09-01', 9999),
      ],
      mistakes: [
        mistake('2026-08-18', 'implementation_bug', { topicId: 't1' }),
        mistake('2026-08-19', 'edge_case', { topicId: 't2', resolved: true }),
        mistake('2026-07-01', 'no_idea'),
      ],
      contests: [
        contest('2026-08-22', {
          status: 'finished',
          problems: [
            { id: 'a', label: 'A', title: '', url: '', topicId: null, status: 'solved', seconds: 600, attempts: 1, points: null, maxPoints: null, notes: '', upsolvedProblemId: null },
            { id: 'b', label: 'B', title: '', url: '', topicId: null, status: 'attempted', seconds: 900, attempts: 2, points: null, maxPoints: null, notes: '', upsolvedProblemId: null },
          ],
        }),
      ],
      dailyGoals: [
        dailyGoal('2026-08-17', {
          targetStudyMinutes: 90,
          targetProblems: 3,
          tasks: [makeTask({ text: 'a', done: true }), makeTask({ text: 'b', done: false })],
        }),
        dailyGoal('2026-08-18', { targetStudyMinutes: 120, targetProblems: 4, tasks: [makeTask({ text: 'c', done: true })] }),
      ],
      upsolve: [],
    });

  it('scopes every metric to the period', () => {
    const stats = build();
    expect(stats.results.attempted).toBe(3);
    expect(stats.focusedSeconds).toBe(9000);
    expect(stats.mistakeTotal).toBe(2);
    expect(stats.days).toHaveLength(7);
  });

  it('computes solve rates and averages', () => {
    const stats = build();
    expect(stats.results.independentRate).toBeCloseTo(1 / 3);
    expect(stats.averageSolveSeconds).toBe(1200);
    expect(stats.activeDays).toBe(3);
  });

  it('tracks contests and tasks', () => {
    const stats = build();
    expect(stats.contestsFinished).toBe(1);
    expect(stats.contestsStarted).toBe(1);
    expect(stats.contestProblemsSolved).toBe(1);
    expect(stats.tasksPlanned).toBe(3);
    expect(stats.tasksCompleted).toBe(2);
    expect(stats.targetStudyMinutes).toBe(210);
    expect(stats.targetProblems).toBe(7);
  });

  it('tracks backlogs and unresolved mistakes', () => {
    const stats = build();
    expect(stats.revisionRemaining).toBe(1);
    expect(stats.unresolvedMistakes).toBe(1);
  });

  it('produces a coherent empty snapshot', () => {
    const stats = computePeriodStats({
      periodKey: '2026-W34',
      kind: 'weekly',
      start: WEEK.start,
      end: WEEK.end,
      problems: [],
      sessions: [],
      mistakes: [],
      contests: [],
      dailyGoals: [],
      topics: [],
      upsolve: [],
    });
    expect(stats.focusedSeconds).toBe(0);
    expect(stats.results.independentRate).toBeNull();
    expect(stats.averageSolveSeconds).toBeNull();
    expect(stats.mostPracticedTopicId).toBeNull();
    expect(stats.activeDays).toBe(0);
    expect(stats.days).toHaveLength(7);
  });

  it('aggregates a full month the same way', () => {
    const stats = computePeriodStats({
      periodKey: '2026-08',
      kind: 'monthly',
      start: '2026-08-01',
      end: '2026-08-31',
      problems: [
        problem('2026-08-03', 'solved_independently'),
        problem('2026-08-17', 'solved_independently'),
        problem('2026-08-29', 'unsolved'),
        problem('2026-07-31', 'solved_independently'),
        problem('2026-09-01', 'solved_independently'),
      ],
      sessions: [session('2026-08-03', 3600), session('2026-07-31', 3600)],
      mistakes: [],
      contests: [],
      dailyGoals: [],
      topics: [],
      upsolve: [],
    });
    expect(stats.days).toHaveLength(31);
    expect(stats.results.attempted).toBe(3);
    expect(stats.results.independentRate).toBeCloseTo(2 / 3);
    expect(stats.focusedSeconds).toBe(3600);
  });
});

describe('computeDayProgress', () => {
  it('compares planned against actual', () => {
    const goal = dailyGoal('2026-08-17', {
      targetStudyMinutes: 120,
      targetProblems: 4,
      tasks: [makeTask({ text: 'a', done: true }), makeTask({ text: 'b', done: false })],
    });
    const progress = computeDayProgress(
      '2026-08-17',
      goal,
      [session('2026-08-17', 3600)],
      [
        problem('2026-08-17', 'solved_independently'),
        problem('2026-08-17', 'solved_with_hint'),
        problem('2026-08-17', 'unsolved'),
      ],
    );
    expect(progress.focusedSeconds).toBe(3600);
    expect(progress.targetSeconds).toBe(7200);
    expect(progress.studyPercent).toBe(50);
    expect(progress.problemsAttempted).toBe(3);
    expect(progress.problemsSolved).toBe(2);
    expect(progress.problemPercent).toBe(50);
    expect(progress.taskPercent).toBe(50);
    expect(progress.overallPercent).toBe(50);
  });

  it('caps each component at 100 when averaging overall progress', () => {
    const goal = dailyGoal('2026-08-17', { targetStudyMinutes: 60, targetProblems: 1, tasks: [] });
    const progress = computeDayProgress(
      '2026-08-17',
      goal,
      [session('2026-08-17', 36_000)], // 10h against a 1h target
      [problem('2026-08-17', 'solved_independently')],
    );
    expect(progress.studyPercent).toBe(1000);
    expect(progress.overallPercent).toBe(100);
  });

  it('reports null progress when no plan exists', () => {
    const progress = computeDayProgress('2026-08-17', undefined, [], []);
    expect(progress.overallPercent).toBeNull();
    expect(progress.studyPercent).toBeNull();
  });
});

describe('computeStreak', () => {
  const buckets = (dates: string[]) =>
    dates.map((date) => ({ date, seconds: 3600, problems: 1, solvedIndependently: 1 }));

  it('counts consecutive active days ending today', () => {
    expect(computeStreak(buckets(['2026-08-19', '2026-08-20', '2026-08-21']), '2026-08-21')).toBe(3);
  });

  it('still counts the streak when today has no activity yet', () => {
    expect(computeStreak(buckets(['2026-08-19', '2026-08-20']), '2026-08-21')).toBe(2);
  });

  it('breaks on a gap', () => {
    expect(computeStreak(buckets(['2026-08-17', '2026-08-20', '2026-08-21']), '2026-08-21')).toBe(2);
  });

  it('is zero with no activity', () => {
    expect(computeStreak([], '2026-08-21')).toBe(0);
    expect(computeStreak(buckets(['2026-08-01']), '2026-08-21')).toBe(0);
  });
});
