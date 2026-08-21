/**
 * Live data hooks.
 *
 * Dexie's `useLiveQuery` re-runs a query whenever the underlying tables
 * change, so any write anywhere in the app updates every screen showing that
 * data — including another browser tab. Components never hold their own copy
 * of persisted state, which is what keeps the dashboard and the reports from
 * disagreeing.
 *
 * Each hook returns a stable empty default while the first query resolves, so
 * callers never branch on `undefined`.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/db';
import {
  contestsRepo,
  dailyRepo,
  docsRepo,
  foldersRepo,
  mistakesRepo,
  problemsRepo,
  reportsRepo,
  topicsRepo,
  upsolveRepo,
} from '@/db/repositories';
import type {
  Contest,
  DailyGoal,
  DateKey,
  Doc,
  DocFolder,
  ID,
  Mistake,
  Problem,
  Report,
  ReportKind,
  StudySession,
  TimerRecord,
  Topic,
  UpsolveItem,
} from '@/domain/types';

const EMPTY: never[] = [];

export function useProblems(): Problem[] {
  return useLiveQuery(() => problemsRepo.listRecent(), [], EMPTY as Problem[]);
}

export function useProblem(id: ID | null | undefined): Problem | undefined {
  return useLiveQuery(() => (id ? db.problems.get(id) : undefined), [id]);
}

export function useTopics(): Topic[] {
  return useLiveQuery(() => topicsRepo.listOrdered(), [], EMPTY as Topic[]);
}

export function useMistakes(): Mistake[] {
  return useLiveQuery(() => mistakesRepo.listRecent(), [], EMPTY as Mistake[]);
}

export function useSessions(): StudySession[] {
  return useLiveQuery(() => db.sessions.toArray(), [], EMPTY as StudySession[]);
}

export function useSessionsInRange(start: DateKey, end: DateKey): StudySession[] {
  return useLiveQuery(
    () => db.sessions.where('date').between(start, end, true, true).toArray(),
    [start, end],
    EMPTY as StudySession[],
  );
}

export function useDailyGoals(): DailyGoal[] {
  return useLiveQuery(() => dailyRepo.listRecent(365), [], EMPTY as DailyGoal[]);
}

export function useDailyGoal(date: DateKey): DailyGoal | undefined {
  return useLiveQuery(() => dailyRepo.byDate(date), [date]);
}

export function useContests(): Contest[] {
  return useLiveQuery(() => contestsRepo.listRecent(), [], EMPTY as Contest[]);
}

export function useContest(id: ID | null | undefined): Contest | undefined {
  return useLiveQuery(() => (id ? db.contests.get(id) : undefined), [id]);
}

export function useRunningContest(): Contest | undefined {
  return useLiveQuery(() => contestsRepo.running(), []);
}

export function useUpsolveItems(): UpsolveItem[] {
  return useLiveQuery(() => upsolveRepo.listAll(), [], EMPTY as UpsolveItem[]);
}

export function useReports(kind: ReportKind): Report[] {
  return useLiveQuery(() => reportsRepo.listByKind(kind), [kind], EMPTY as Report[]);
}

export function useAllReports(): Report[] {
  return useLiveQuery(() => db.reports.toArray(), [], EMPTY as Report[]);
}

export function useReport(kind: ReportKind, periodKey: string | undefined): Report | undefined | null {
  // `null` distinguishes "looked and found nothing" from "still loading".
  return useLiveQuery(
    async () => (periodKey ? ((await reportsRepo.byPeriod(kind, periodKey)) ?? null) : null),
    [kind, periodKey],
  );
}

export function useDocs(): Doc[] {
  return useLiveQuery(() => docsRepo.listSorted(), [], EMPTY as Doc[]);
}

export function useDoc(id: ID | null | undefined): Doc | undefined | null {
  return useLiveQuery(async () => (id ? ((await db.docs.get(id)) ?? null) : null), [id]);
}

export function useFolders(): DocFolder[] {
  return useLiveQuery(() => foldersRepo.listOrdered(), [], EMPTY as DocFolder[]);
}

export function useTimers(): TimerRecord[] {
  return useLiveQuery(() => db.timers.toArray(), [], EMPTY as TimerRecord[]);
}

/** Convenience: every table a report or the analytics screen needs at once. */
export interface AnalyticsCorpus {
  problems: Problem[];
  sessions: StudySession[];
  mistakes: Mistake[];
  contests: Contest[];
  dailyGoals: DailyGoal[];
  topics: Topic[];
  upsolve: UpsolveItem[];
}

export function useAnalyticsCorpus(): AnalyticsCorpus {
  const problems = useProblems();
  const sessions = useSessions();
  const mistakes = useMistakes();
  const contests = useContests();
  const dailyGoals = useDailyGoals();
  const topics = useTopics();
  const upsolve = useUpsolveItems();
  return { problems, sessions, mistakes, contests, dailyGoals, topics, upsolve };
}
