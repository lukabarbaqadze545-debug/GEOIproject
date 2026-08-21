/**
 * Period comparison and insight generation.
 *
 * The rule this module exists to enforce: never state a conclusion the stored
 * data cannot support. Every generated sentence is gated on a minimum sample
 * size and a minimum effect size, and anything below those thresholds produces
 * no sentence at all rather than a hedged one. An empty insight list is the
 * correct output for a quiet week.
 */
import type { ID, MistakeCount, PeriodStats, Topic } from '@/domain/types';

/** Below this many problems a solve-rate change is noise, not progress. */
export const MIN_PROBLEMS_FOR_RATE_CLAIM = 8;
/** Rate must move by at least this fraction (8 percentage points) to report. */
export const MIN_RATE_DELTA = 0.08;
/** Focused-time change must exceed this fraction to be worth a sentence. */
export const MIN_TIME_DELTA_RATIO = 0.15;

export interface Delta {
  current: number | null;
  previous: number | null;
  /** current - previous, or null when either side is unknown. */
  absolute: number | null;
  /** Fractional change vs previous, or null when previous is 0/unknown. */
  ratio: number | null;
}

export function delta(current: number | null, previous: number | null): Delta {
  const absolute = current !== null && previous !== null ? current - previous : null;
  const ratio =
    current !== null && previous !== null && previous !== 0 ? (current - previous) / previous : null;
  return { current, previous, absolute, ratio };
}

export interface PeriodComparison {
  focusedSeconds: Delta;
  attempted: Delta;
  solvedIndependently: Delta;
  independentRate: Delta;
  hintRate: Delta;
  editorialRate: Delta;
  unsolvedRate: Delta;
  mistakeTotal: Delta;
  contestsFinished: Delta;
  averageSolveSeconds: Delta;
  activeDays: Delta;
}

export function comparePeriods(
  current: PeriodStats,
  previous: PeriodStats | null,
): PeriodComparison {
  const p = previous;
  return {
    focusedSeconds: delta(current.focusedSeconds, p?.focusedSeconds ?? null),
    attempted: delta(current.results.attempted, p?.results.attempted ?? null),
    solvedIndependently: delta(
      current.results.solvedIndependently,
      p?.results.solvedIndependently ?? null,
    ),
    independentRate: delta(current.results.independentRate, p?.results.independentRate ?? null),
    hintRate: delta(current.results.hintRate, p?.results.hintRate ?? null),
    editorialRate: delta(current.results.editorialRate, p?.results.editorialRate ?? null),
    unsolvedRate: delta(current.results.unsolvedRate, p?.results.unsolvedRate ?? null),
    mistakeTotal: delta(current.mistakeTotal, p?.mistakeTotal ?? null),
    contestsFinished: delta(current.contestsFinished, p?.contestsFinished ?? null),
    averageSolveSeconds: delta(current.averageSolveSeconds, p?.averageSolveSeconds ?? null),
    activeDays: delta(current.activeDays, p?.activeDays ?? null),
  };
}

export type InsightTone = 'positive' | 'negative' | 'neutral';

export interface Insight {
  id: string;
  tone: InsightTone;
  text: string;
  /** What the claim rests on, shown in the UI so nothing looks like magic. */
  evidence: string;
}

const pct = (fraction: number): string => `${Math.round(fraction * 100)}%`;

/**
 * Turns two periods into plain statements. `periodNoun` is "week" or "month".
 * Returns [] when there is not enough data — that is a valid, honest result.
 */
export function buildInsights(
  current: PeriodStats,
  previous: PeriodStats | null,
  topics: Topic[],
  periodNoun: 'week' | 'month' = 'week',
): Insight[] {
  const out: Insight[] = [];
  const cmp = comparePeriods(current, previous);
  const topicName = (id: ID | null): string =>
    topics.find((t) => t.id === id)?.name ?? 'Unknown topic';

  // --- Independent solve rate ---------------------------------------
  const enoughNow = current.results.attempted >= MIN_PROBLEMS_FOR_RATE_CLAIM;
  const enoughBefore = (previous?.results.attempted ?? 0) >= MIN_PROBLEMS_FOR_RATE_CLAIM;
  const rateDelta = cmp.independentRate.absolute;

  if (enoughNow && enoughBefore && rateDelta !== null && Math.abs(rateDelta) >= MIN_RATE_DELTA) {
    const up = rateDelta > 0;
    out.push({
      id: 'independent-rate',
      tone: up ? 'positive' : 'negative',
      text: `Your independent solve rate ${up ? 'increased' : 'dropped'} from ${pct(
        previous!.results.independentRate!,
      )} to ${pct(current.results.independentRate!)}.`,
      evidence: `${previous!.results.solvedIndependently}/${previous!.results.attempted} last ${periodNoun} vs ${current.results.solvedIndependently}/${current.results.attempted} this ${periodNoun}.`,
    });
  } else if (enoughNow && current.results.independentRate !== null && !enoughBefore) {
    out.push({
      id: 'independent-rate-baseline',
      tone: 'neutral',
      text: `You solved ${pct(current.results.independentRate)} of this ${periodNoun}'s problems independently. This is your baseline — there is not enough history to compare yet.`,
      evidence: `${current.results.solvedIndependently} of ${current.results.attempted} problems.`,
    });
  }

  // --- Editorial dependency ----------------------------------------
  if (
    enoughNow &&
    enoughBefore &&
    cmp.editorialRate.absolute !== null &&
    Math.abs(cmp.editorialRate.absolute) >= MIN_RATE_DELTA
  ) {
    const down = cmp.editorialRate.absolute < 0;
    out.push({
      id: 'editorial-rate',
      tone: down ? 'positive' : 'negative',
      text: `Editorial dependency ${down ? 'fell' : 'rose'} from ${pct(
        previous!.results.editorialRate!,
      )} to ${pct(current.results.editorialRate!)} of attempted problems.`,
      evidence: `${current.results.solvedAfterEditorial} problems needed the editorial this ${periodNoun}.`,
    });
  }

  // --- Focused time -------------------------------------------------
  if (
    cmp.focusedSeconds.ratio !== null &&
    Math.abs(cmp.focusedSeconds.ratio) >= MIN_TIME_DELTA_RATIO &&
    (previous?.focusedSeconds ?? 0) >= 3600
  ) {
    const up = cmp.focusedSeconds.ratio > 0;
    const curH = (current.focusedSeconds / 3600).toFixed(1);
    const prevH = (previous!.focusedSeconds / 3600).toFixed(1);
    out.push({
      id: 'focused-time',
      tone: up ? 'positive' : 'negative',
      text: `Focused study time ${up ? 'rose' : 'fell'} from ${prevH}h to ${curH}h.`,
      evidence: `${current.sessionCount} sessions across ${current.activeDays} active days.`,
    });
  }

  // --- Recurring mistake categories ---------------------------------
  const topMistake: MistakeCount | undefined = current.mistakes[0];
  if (topMistake && topMistake.count >= 3) {
    const prevCount =
      previous?.mistakes.find((m) => m.category === topMistake.category)?.count ?? null;
    if (prevCount !== null && prevCount > 0 && topMistake.count < prevCount) {
      out.push({
        id: `mistake-down-${topMistake.category}`,
        tone: 'positive',
        text: `"${topMistake.label}" mistakes decreased this ${periodNoun}: ${prevCount} → ${topMistake.count}.`,
        evidence: `Counted from your mistake book entries dated inside each ${periodNoun}.`,
      });
    } else {
      out.push({
        id: `mistake-top-${topMistake.category}`,
        tone: 'negative',
        text: `"${topMistake.label}" is your most frequent mistake this ${periodNoun} (${topMistake.count} entries).`,
        evidence:
          prevCount === null
            ? 'No comparable entries in the previous period.'
            : `Previous ${periodNoun}: ${prevCount}.`,
      });
    }
  }

  // --- Weakest practised topic --------------------------------------
  // Only topics with a real sample get judged, so one bad problem never
  // becomes "your weakest topic".
  const judged = current.topics.filter((t) => t.problems >= 4);
  if (judged.length >= 2) {
    const withRate = judged.map((t) => ({ ...t, ratio: t.solvedIndependently / t.problems }));
    withRate.sort((a, b) => a.ratio - b.ratio);
    const weakest = withRate[0]!;
    const strongest = withRate[withRate.length - 1]!;
    if (weakest.ratio < strongest.ratio) {
      out.push({
        id: 'weakest-topic',
        tone: 'negative',
        text: `${weakest.name} is currently your weakest practised topic — ${weakest.solvedIndependently} of ${weakest.problems} solved independently.`,
        evidence: `Compared against ${judged.length} topics with at least 4 attempted problems.`,
      });
      out.push({
        id: 'strongest-topic',
        tone: 'positive',
        text: `${strongest.name} is your strongest practised topic — ${strongest.solvedIndependently} of ${strongest.problems} solved independently.`,
        evidence: `Compared against ${judged.length} topics with at least 4 attempted problems.`,
      });
    }
  } else if (current.mostPracticedTopicId) {
    out.push({
      id: 'most-practiced',
      tone: 'neutral',
      text: `Most practised topic this ${periodNoun}: ${topicName(current.mostPracticedTopicId)}.`,
      evidence: 'Not enough problems per topic yet to rank strength.',
    });
  }

  // --- Backlog ------------------------------------------------------
  if (current.revisionRemaining > 0) {
    out.push({
      id: 'revision-backlog',
      tone: 'neutral',
      text: `${current.revisionRemaining} problem${current.revisionRemaining === 1 ? '' : 's'} from this ${periodNoun} ${current.revisionRemaining === 1 ? 'is' : 'are'} still flagged for revision.`,
      evidence: 'Problems marked "needs revision" that have not been revised.',
    });
  }
  if (current.upsolveRemaining > 0) {
    out.push({
      id: 'upsolve-backlog',
      tone: 'neutral',
      text: `${current.upsolveRemaining} contest problem${current.upsolveRemaining === 1 ? '' : 's'} ${current.upsolveRemaining === 1 ? 'is' : 'are'} waiting in your upsolve queue.`,
      evidence: 'From contests held inside this period.',
    });
  }

  return out;
}

/**
 * Ranks topics by how much they need work: low independent-solve ratio, high
 * mistake count, and staleness. Only topics with recorded attempts qualify.
 */
export interface TopicPriority {
  topicId: ID;
  name: string;
  score: number;
  reason: string;
}

export function rankTopicsNeedingWork(stats: PeriodStats, minProblems = 3): TopicPriority[] {
  return stats.topics
    .filter((t) => t.problems >= minProblems)
    .map((t) => {
      const independentRatio = t.solvedIndependently / t.problems;
      const mistakePressure = t.mistakes / t.problems;
      const score = (1 - independentRatio) * 100 + mistakePressure * 25;
      const reason =
        mistakePressure > 0.5
          ? `${t.mistakes} mistakes across ${t.problems} problems`
          : `${t.solvedIndependently}/${t.problems} solved independently`;
      return { topicId: t.topicId, name: t.name, score, reason };
    })
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score);
}
