/**
 * Contest timing and review, kept out of the components so both the run screen
 * and the review screen agree on what "remaining" and "solved" mean.
 */
import type { Contest, ContestProblem } from '@/domain/types';

/** Seconds elapsed, derived from wall clock while running. */
export function contestElapsed(contest: Contest, now: number = Date.now()): number {
  if (contest.status !== 'running' || contest.startedAt === null) return contest.elapsedSeconds;
  return contest.elapsedSeconds + Math.max(0, Math.floor((now - contest.startedAt) / 1000));
}

/** Seconds left; clamped at zero. */
export function contestRemaining(contest: Contest, now: number = Date.now()): number {
  return Math.max(0, contest.durationMinutes * 60 - contestElapsed(contest, now));
}

export function isExpired(contest: Contest, now: number = Date.now()): boolean {
  return contestRemaining(contest, now) <= 0;
}

export interface ContestSummary {
  solved: number;
  attempted: number;
  partial: number;
  untouched: number;
  totalProblems: number;
  score: number | null;
  maxScore: number | null;
  timeOnProblems: number;
  /** Problems that should go into the upsolve queue. */
  unfinished: ContestProblem[];
}

export function summariseContest(contest: Contest): ContestSummary {
  const solved = contest.problems.filter((p) => p.status === 'solved');
  const partial = contest.problems.filter((p) => p.status === 'partial');
  const attempted = contest.problems.filter((p) => p.status === 'attempted');
  const untouched = contest.problems.filter((p) => p.status === 'not_attempted');

  const pointsEntered = contest.problems.some((p) => p.points !== null);
  const score = contest.score ?? (pointsEntered
    ? contest.problems.reduce((sum, p) => sum + (p.points ?? 0), 0)
    : null);
  const maxEntered = contest.problems.some((p) => p.maxPoints !== null);
  const maxScore = contest.maxScore ?? (maxEntered
    ? contest.problems.reduce((sum, p) => sum + (p.maxPoints ?? 0), 0)
    : null);

  return {
    solved: solved.length,
    attempted: attempted.length,
    partial: partial.length,
    untouched: untouched.length,
    totalProblems: contest.problems.length,
    score,
    maxScore,
    timeOnProblems: contest.problems.reduce((sum, p) => sum + p.seconds, 0),
    unfinished: [...partial, ...attempted, ...untouched],
  };
}

/** Next label in the A, B, C… sequence for a contest's problem list. */
export function nextProblemLabel(problems: ContestProblem[]): string {
  const used = new Set(problems.map((p) => p.label.toUpperCase()));
  for (let i = 0; i < 26; i += 1) {
    const label = String.fromCharCode(65 + i);
    if (!used.has(label)) return label;
  }
  return String(problems.length + 1);
}
