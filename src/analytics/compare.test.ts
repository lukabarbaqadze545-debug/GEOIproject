import { describe, expect, it } from 'vitest';
import { buildInsights, comparePeriods, delta, rankTopicsNeedingWork } from './compare';
import { computePeriodStats } from './stats';
import { mistake, problem, session, topic } from '@/test/factories';
import type { PeriodStats, Topic } from '@/domain/types';

const TOPICS: Topic[] = [topic('Loops', 't1'), topic('Dynamic Programming', 't2')];

interface BuildOpts {
  start: string;
  end: string;
  independent?: number;
  hint?: number;
  editorial?: number;
  unsolved?: number;
  seconds?: number;
  mistakes?: [string, number][];
  topicSplit?: { topicId: string; independent: number; total: number }[];
}

function stats(opts: BuildOpts): PeriodStats {
  const problems = [
    ...Array.from({ length: opts.independent ?? 0 }, () => problem(opts.start, 'solved_independently')),
    ...Array.from({ length: opts.hint ?? 0 }, () => problem(opts.start, 'solved_with_hint')),
    ...Array.from({ length: opts.editorial ?? 0 }, () => problem(opts.start, 'solved_after_editorial')),
    ...Array.from({ length: opts.unsolved ?? 0 }, () => problem(opts.start, 'unsolved')),
    ...(opts.topicSplit ?? []).flatMap((t) => [
      ...Array.from({ length: t.independent }, () =>
        problem(opts.start, 'solved_independently', { topicId: t.topicId }),
      ),
      ...Array.from({ length: t.total - t.independent }, () =>
        problem(opts.start, 'unsolved', { topicId: t.topicId }),
      ),
    ]),
  ];

  return computePeriodStats({
    periodKey: 'test',
    kind: 'weekly',
    start: opts.start,
    end: opts.end,
    problems,
    sessions: opts.seconds ? [session(opts.start, opts.seconds)] : [],
    mistakes: (opts.mistakes ?? []).flatMap(([category, count]) =>
      Array.from({ length: count }, () => mistake(opts.start, category as 'edge_case')),
    ),
    contests: [],
    dailyGoals: [],
    topics: TOPICS,
    upsolve: [],
  });
}

const PREV = { start: '2026-08-10', end: '2026-08-16' };
const CUR = { start: '2026-08-17', end: '2026-08-23' };

describe('delta', () => {
  it('computes absolute and ratio changes', () => {
    expect(delta(10, 5)).toEqual({ current: 10, previous: 5, absolute: 5, ratio: 1 });
  });

  it('returns null where a side is unknown or the base is zero', () => {
    expect(delta(10, null).absolute).toBeNull();
    expect(delta(null, 5).absolute).toBeNull();
    expect(delta(10, 0).ratio).toBeNull();
  });
});

describe('comparePeriods', () => {
  it('handles a missing previous period', () => {
    const cmp = comparePeriods(stats({ ...CUR, independent: 5 }), null);
    expect(cmp.attempted.current).toBe(5);
    expect(cmp.attempted.previous).toBeNull();
    expect(cmp.attempted.absolute).toBeNull();
  });

  it('compares matching metrics', () => {
    const cmp = comparePeriods(
      stats({ ...CUR, independent: 8, unsolved: 2, seconds: 7200 }),
      stats({ ...PREV, independent: 4, unsolved: 6, seconds: 3600 }),
    );
    expect(cmp.solvedIndependently.absolute).toBe(4);
    expect(cmp.independentRate.absolute).toBeCloseTo(0.4);
    expect(cmp.focusedSeconds.ratio).toBe(1);
  });
});

describe('buildInsights', () => {
  it('reports a real rate improvement with both periods well sampled', () => {
    const insights = buildInsights(
      stats({ ...CUR, independent: 7, unsolved: 5 }), // 58%
      stats({ ...PREV, independent: 5, unsolved: 7 }), // 42%
      TOPICS,
    );
    const rate = insights.find((i) => i.id === 'independent-rate');
    expect(rate).toBeDefined();
    expect(rate!.tone).toBe('positive');
    expect(rate!.text).toContain('42%');
    expect(rate!.text).toContain('58%');
  });

  it('stays silent about rates when the sample is too small', () => {
    const insights = buildInsights(
      stats({ ...CUR, independent: 3, unsolved: 1 }),
      stats({ ...PREV, independent: 1, unsolved: 3 }),
      TOPICS,
    );
    expect(insights.find((i) => i.id === 'independent-rate')).toBeUndefined();
  });

  it('stays silent when the rate barely moved', () => {
    // 50% -> 54%: below the 8-point effect threshold.
    const insights = buildInsights(
      stats({ ...CUR, independent: 27, unsolved: 23 }),
      stats({ ...PREV, independent: 25, unsolved: 25 }),
      TOPICS,
    );
    expect(insights.find((i) => i.id === 'independent-rate')).toBeUndefined();
  });

  it('gives a baseline statement instead of a comparison on the first week', () => {
    const insights = buildInsights(stats({ ...CUR, independent: 6, unsolved: 4 }), null, TOPICS);
    const baseline = insights.find((i) => i.id === 'independent-rate-baseline');
    expect(baseline).toBeDefined();
    expect(baseline!.text).toContain('საწყისი დონეა');
  });

  it('produces nothing at all for two empty periods', () => {
    expect(buildInsights(stats(CUR), stats(PREV), TOPICS)).toEqual([]);
  });

  it('reports falling editorial dependency as positive', () => {
    const insights = buildInsights(
      stats({ ...CUR, independent: 8, editorial: 2 }), // 20%
      stats({ ...PREV, independent: 3, editorial: 7 }), // 70%
      TOPICS,
    );
    const editorial = insights.find((i) => i.id === 'editorial-rate');
    expect(editorial?.tone).toBe('positive');
  });

  it('names the weakest practised topic only with enough evidence', () => {
    const insights = buildInsights(
      stats({
        ...CUR,
        topicSplit: [
          { topicId: 't1', independent: 5, total: 6 },
          { topicId: 't2', independent: 1, total: 6 },
        ],
      }),
      null,
      TOPICS,
    );
    const weakest = insights.find((i) => i.id === 'weakest-topic');
    expect(weakest?.text).toContain('Dynamic Programming');
    expect(insights.find((i) => i.id === 'strongest-topic')?.text).toContain('Loops');
  });

  it('does not rank topic strength from a single problem', () => {
    const insights = buildInsights(
      stats({
        ...CUR,
        topicSplit: [
          { topicId: 't1', independent: 1, total: 1 },
          { topicId: 't2', independent: 0, total: 1 },
        ],
      }),
      null,
      TOPICS,
    );
    expect(insights.find((i) => i.id === 'weakest-topic')).toBeUndefined();
  });

  it('reports a decrease in a recurring mistake category', () => {
    const insights = buildInsights(
      stats({ ...CUR, mistakes: [['edge_case', 3]] }),
      stats({ ...PREV, mistakes: [['edge_case', 9]] }),
      TOPICS,
    );
    const down = insights.find((i) => i.id === 'mistake-down-edge_case');
    expect(down?.tone).toBe('positive');
    expect(down?.text).toContain('9 → 3');
  });

  it('flags the dominant mistake category when it is not improving', () => {
    const insights = buildInsights(stats({ ...CUR, mistakes: [['implementation_bug', 8]] }), null, TOPICS);
    const top = insights.find((i) => i.id === 'mistake-top-implementation_bug');
    expect(top?.tone).toBe('negative');
    expect(top?.text).toContain('შეცდომა კოდში');
  });

  it('ignores a mistake category seen only once or twice', () => {
    const insights = buildInsights(stats({ ...CUR, mistakes: [['debugging', 2]] }), null, TOPICS);
    expect(insights.some((i) => i.id.startsWith('mistake-'))).toBe(false);
  });

  it('uses the right period noun for months', () => {
    const insights = buildInsights(
      stats({ ...CUR, independent: 9, unsolved: 3 }),
      stats({ ...PREV, independent: 3, unsolved: 9 }),
      TOPICS,
      'month',
    );
    expect(insights.find((i) => i.id === 'independent-rate')!.evidence).toContain('თვეში');
  });

  it('attaches evidence to every claim it makes', () => {
    const insights = buildInsights(
      stats({ ...CUR, independent: 7, unsolved: 5, seconds: 20_000 }),
      stats({ ...PREV, independent: 3, unsolved: 9, seconds: 7200 }),
      TOPICS,
    );
    expect(insights.length).toBeGreaterThan(0);
    for (const insight of insights) {
      expect(insight.evidence.length).toBeGreaterThan(0);
    }
  });
});

describe('rankTopicsNeedingWork', () => {
  it('puts the lowest independent-solve ratio first', () => {
    const ranked = rankTopicsNeedingWork(
      stats({
        ...CUR,
        topicSplit: [
          { topicId: 't1', independent: 4, total: 5 },
          { topicId: 't2', independent: 1, total: 5 },
        ],
      }),
    );
    expect(ranked[0]!.name).toBe('Dynamic Programming');
    expect(ranked[0]!.reason).toContain('1/5');
  });

  it('ignores topics without enough attempts', () => {
    const ranked = rankTopicsNeedingWork(
      stats({ ...CUR, topicSplit: [{ topicId: 't1', independent: 0, total: 2 }] }),
    );
    expect(ranked).toEqual([]);
  });
});
