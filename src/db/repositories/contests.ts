import { db } from '@/db/db';
import { createRepository } from './base';
import { makeUpsolveItem } from '@/domain/factories';
import type { Contest, ContestProblem, DateKey, ID, UpsolveItem } from '@/domain/types';

const base = createRepository<Contest>(db.contests);
const upsolveBase = createRepository<UpsolveItem>(db.upsolve);

export const contestsRepo = {
  ...base,

  async listRecent(): Promise<Contest[]> {
    const all = await db.contests.toArray();
    return all.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)));
  },

  byDateRange(start: DateKey, end: DateKey): Promise<Contest[]> {
    return db.contests.where('date').between(start, end, true, true).toArray();
  },

  /** The contest currently in progress, if any. At most one may be running. */
  async running(): Promise<Contest | undefined> {
    return db.contests.where('status').equals('running').first();
  },

  async updateProblem(contestId: ID, problemId: ID, patch: Partial<ContestProblem>): Promise<void> {
    const contest = await db.contests.get(contestId);
    if (!contest) return;
    await base.update(contestId, {
      problems: contest.problems.map((p) => (p.id === problemId ? { ...p, ...patch } : p)),
    });
  },
};

export const upsolveRepo = {
  ...upsolveBase,

  async listOpen(): Promise<UpsolveItem[]> {
    const all = await db.upsolve.toArray();
    return all.filter((u) => !u.done).sort((a, b) => a.createdAt - b.createdAt);
  },

  async listAll(): Promise<UpsolveItem[]> {
    const all = await db.upsolve.toArray();
    return all.sort((a, b) => Number(a.done) - Number(b.done) || b.createdAt - a.createdAt);
  },

  byContest(contestId: ID): Promise<UpsolveItem[]> {
    return db.upsolve.where('contestId').equals(contestId).toArray();
  },

  /**
   * Builds the upsolve queue for a finished contest: every problem that was not
   * solved. Re-running is safe — existing entries for the same contest problem
   * are left alone so notes typed on them survive.
   */
  async syncFromContest(contest: Contest): Promise<number> {
    const existing = await this.byContest(contest.id);
    const known = new Set(existing.map((u) => u.problemLabel));
    const toAdd = contest.problems
      .filter((p) => p.status !== 'solved' && !known.has(p.label))
      .map((p) =>
        makeUpsolveItem({
          contestId: contest.id,
          contestName: contest.name,
          problemLabel: p.label,
          title: p.title,
          url: p.url,
          topicId: p.topicId,
          reason:
            p.status === 'not_attempted'
              ? 'Not attempted during the contest'
              : p.status === 'partial'
                ? 'Partial score — finish the full solution'
                : 'ნაცადი, მაგრამ ამოუხსნელი',
        }),
      );
    if (toAdd.length) await db.upsolve.bulkPut(toAdd);
    return toAdd.length;
  },

  async setDone(id: ID, done: boolean, problemId: ID | null = null): Promise<void> {
    await upsolveBase.update(id, { done, doneAt: done ? Date.now() : null, problemId });
  },
};
