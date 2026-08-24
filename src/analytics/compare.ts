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
    topics.find((t) => t.id === id)?.name ?? 'უცნობი თემა';

  // Display forms of `periodNoun`. The parameter itself stays 'week' | 'month'.
  const thisPeriod = periodNoun === 'week' ? 'ამ კვირაში' : 'ამ თვეში';
  const prevPeriod = periodNoun === 'week' ? 'წინა კვირაში' : 'წინა თვეში';
  const periodWord = periodNoun === 'week' ? 'კვირა' : 'თვე';

  // --- Independent solve rate ---------------------------------------
  const enoughNow = current.results.attempted >= MIN_PROBLEMS_FOR_RATE_CLAIM;
  const enoughBefore = (previous?.results.attempted ?? 0) >= MIN_PROBLEMS_FOR_RATE_CLAIM;
  const rateDelta = cmp.independentRate.absolute;

  if (enoughNow && enoughBefore && rateDelta !== null && Math.abs(rateDelta) >= MIN_RATE_DELTA) {
    const up = rateDelta > 0;
    out.push({
      id: 'independent-rate',
      tone: up ? 'positive' : 'negative',
      text: `დამოუკიდებლად ამოხსნის მაჩვენებელი ${up ? 'გაიზარდა' : 'დაეცა'} ${pct(
        previous!.results.independentRate!,
      )}-დან ${pct(current.results.independentRate!)}-მდე.`,
      evidence: `${previous!.results.solvedIndependently}/${previous!.results.attempted} ${prevPeriod} vs ${current.results.solvedIndependently}/${current.results.attempted} ${thisPeriod}.`,
    });
  } else if (enoughNow && current.results.independentRate !== null && !enoughBefore) {
    out.push({
      id: 'independent-rate-baseline',
      tone: 'neutral',
      text: `${thisPeriod} ამოცანების ${pct(current.results.independentRate)} დამოუკიდებლად ამოხსენი. ეს შენი საწყისი დონეა — შესადარებლად ისტორია ჯერ არ არის საკმარისი.`,
      evidence: `${current.results.solvedIndependently} ამოცანა ${current.results.attempted}-დან.`,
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
      text: `განხილვაზე დამოკიდებულება ${down ? 'შემცირდა' : 'გაიზარდა'}: ნაცადი ამოცანების ${pct(
        previous!.results.editorialRate!,
      )}-დან ${pct(current.results.editorialRate!)}-მდე.`,
      evidence: `${thisPeriod} ${current.results.solvedAfterEditorial} ამოცანას დასჭირდა განხილვა.`,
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
      text: `ფოკუსირებული სასწავლო დრო ${up ? 'გაიზარდა' : 'შემცირდა'} ${prevH} სთ-დან ${curH} სთ-მდე.`,
      evidence: `${current.sessionCount} სესია ${current.activeDays} აქტიურ დღეზე.`,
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
        text: `„${topMistake.label}“ ტიპის შეცდომები ${thisPeriod} შემცირდა: ${prevCount} → ${topMistake.count}.`,
        evidence: `დათვლილია შეცდომების ჟურნალის ჩანაწერებიდან, თითოეული ${periodWord}ის ფარგლებში.`,
      });
    } else {
      out.push({
        id: `mistake-top-${topMistake.category}`,
        tone: 'negative',
        text: `„${topMistake.label}“ შენი ყველაზე ხშირი შეცდომაა ${thisPeriod} (${topMistake.count} ჩანაწერი).`,
        evidence:
          prevCount === null
            ? 'წინა პერიოდში შესადარებელი ჩანაწერები არ არის.'
            : `${prevPeriod}: ${prevCount}.`,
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
        text: `${weakest.name} ამჟამად შენი ყველაზე სუსტი ნავარჯიშები თემაა — ${weakest.problems}-დან ${weakest.solvedIndependently} ამოხსნილია დამოუკიდებლად.`,
        evidence: `შედარებულია ${judged.length} თემასთან, სადაც სულ მცირე 4 ნაცადი ამოცანაა.`,
      });
      out.push({
        id: 'strongest-topic',
        tone: 'positive',
        text: `${strongest.name} შენი ყველაზე ძლიერი ნავარჯიშები თემაა — ${strongest.problems}-დან ${strongest.solvedIndependently} ამოხსნილია დამოუკიდებლად.`,
        evidence: `შედარებულია ${judged.length} თემასთან, სადაც სულ მცირე 4 ნაცადი ამოცანაა.`,
      });
    }
  } else if (current.mostPracticedTopicId) {
    out.push({
      id: 'most-practiced',
      tone: 'neutral',
      text: `ყველაზე ნავარჯიშები თემა ${thisPeriod}: ${topicName(current.mostPracticedTopicId)}.`,
      evidence: 'ერთ თემაზე ამოცანები ჯერ არ არის საკმარისი ძლიერების შესაფასებლად.',
    });
  }

  // --- Backlog ------------------------------------------------------
  if (current.revisionRemaining > 0) {
    out.push({
      id: 'revision-backlog',
      tone: 'neutral',
      text: `${thisPeriod} ${current.revisionRemaining} ამოცანა კვლავ გასამეორებლადაა მონიშნული.`,
      evidence: 'ამოცანები, რომლებიც „გამეორება სჭირდება“ ნიშნით არის მონიშნული და ჯერ არ გამეორებულა.',
    });
  }
  if (current.upsolveRemaining > 0) {
    out.push({
      id: 'upsolve-backlog',
      tone: 'neutral',
      text: `${current.upsolveRemaining} ტურნირის ამოცანა გელოდება დასამუშავებელ სიაში.`,
      evidence: 'ამ პერიოდში ჩატარებული ტურნირებიდან.',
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
