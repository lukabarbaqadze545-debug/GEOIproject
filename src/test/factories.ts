/** Fixture helpers shared by the analytics and report tests. */
import { makeContest, makeDailyGoal, makeMistake, makeProblem, makeSession, makeTopic } from '@/domain/factories';
import type {
  Contest,
  DailyGoal,
  DateKey,
  Mistake,
  MistakeCategory,
  Problem,
  ProblemResult,
  StudySession,
  Topic,
} from '@/domain/types';

export function topic(name: string, id: string): Topic {
  return makeTopic({ id, name, category: 'C++' });
}

export function problem(
  date: DateKey,
  result: ProblemResult,
  patch: Partial<Problem> = {},
): Problem {
  return makeProblem({ dateAttempted: date, result, title: `${result} ${date}`, ...patch });
}

export function session(date: DateKey, seconds: number, patch: Partial<StudySession> = {}): StudySession {
  return makeSession({ date, seconds, ...patch });
}

export function mistake(date: DateKey, category: MistakeCategory, patch: Partial<Mistake> = {}): Mistake {
  return makeMistake({ date, category, ...patch });
}

export function contest(date: DateKey, patch: Partial<Contest> = {}): Contest {
  return makeContest({ date, ...patch });
}

export function dailyGoal(date: DateKey, patch: Partial<DailyGoal> = {}): DailyGoal {
  return makeDailyGoal(date, patch);
}
