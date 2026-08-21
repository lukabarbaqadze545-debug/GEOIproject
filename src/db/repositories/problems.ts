import { db } from '@/db/db';
import { createRepository, touch } from './base';
import type { DateKey, ID, Problem } from '@/domain/types';

const base = createRepository<Problem>(db.problems);

export const problemsRepo = {
  ...base,

  /** Newest attempts first — the order every list in the app wants. */
  async listRecent(limit?: number): Promise<Problem[]> {
    const all = await db.problems.toArray();
    all.sort((a, b) => (a.dateAttempted === b.dateAttempted ? b.createdAt - a.createdAt : b.dateAttempted.localeCompare(a.dateAttempted)));
    return limit ? all.slice(0, limit) : all;
  },

  byDateRange(start: DateKey, end: DateKey): Promise<Problem[]> {
    return db.problems.where('dateAttempted').between(start, end, true, true).toArray();
  },

  byTopic(topicId: ID): Promise<Problem[]> {
    return db.problems.where('topicId').equals(topicId).toArray();
  },

  byContest(contestId: ID): Promise<Problem[]> {
    return db.problems.where('contestId').equals(contestId).toArray();
  },

  async needingRevision(): Promise<Problem[]> {
    const all = await db.problems.toArray();
    return all
      .filter((p) => p.needsRevision && p.revisionDoneAt === null)
      .sort((a, b) => a.dateAttempted.localeCompare(b.dateAttempted));
  },

  /** Adds seconds to the tracked time (timer stop, or a manual "+15m"). */
  async addTime(id: ID, seconds: number): Promise<Problem | undefined> {
    const current = await db.problems.get(id);
    if (!current) return undefined;
    const next = touch({
      ...current,
      timeSpentSeconds: Math.max(0, current.timeSpentSeconds + seconds),
    });
    await db.problems.put(next);
    return next;
  },

  async toggleRevision(id: ID, needsRevision: boolean): Promise<void> {
    await base.update(id, { needsRevision, revisionDoneAt: null });
  },

  async markRevised(id: ID): Promise<void> {
    await base.update(id, { revisionDoneAt: Date.now() });
  },

  /** Distinct non-empty sources, for filter dropdowns. */
  async sources(): Promise<string[]> {
    const all = await db.problems.toArray();
    return [...new Set(all.map((p) => p.source.trim()).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b),
    );
  },
};
