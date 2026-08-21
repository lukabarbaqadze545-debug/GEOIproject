import { db } from '@/db/db';
import { createRepository } from './base';
import type { DateKey, ID, Mistake } from '@/domain/types';

const base = createRepository<Mistake>(db.mistakes);

export const mistakesRepo = {
  ...base,

  async listRecent(limit?: number): Promise<Mistake[]> {
    const all = await db.mistakes.toArray();
    all.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));
    return limit ? all.slice(0, limit) : all;
  },

  byDateRange(start: DateKey, end: DateKey): Promise<Mistake[]> {
    return db.mistakes.where('date').between(start, end, true, true).toArray();
  },

  byProblem(problemId: ID): Promise<Mistake[]> {
    return db.mistakes.where('problemId').equals(problemId).toArray();
  },

  async unresolved(): Promise<Mistake[]> {
    const all = await db.mistakes.toArray();
    return all.filter((m) => !m.resolved);
  },

  async setResolved(id: ID, resolved: boolean): Promise<void> {
    await base.update(id, { resolved, resolvedAt: resolved ? Date.now() : null });
  },
};
