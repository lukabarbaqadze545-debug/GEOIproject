import { db } from '@/db/db';
import { createRepository } from './base';
import { makeDailyGoal, makeTask } from '@/domain/factories';
import type { DailyGoal, DailyTask, DateKey, ID } from '@/domain/types';

const base = createRepository<DailyGoal>(db.dailyGoals);

export const dailyRepo = {
  ...base,

  byDate(date: DateKey): Promise<DailyGoal | undefined> {
    return db.dailyGoals.where('date').equals(date).first();
  },

  /**
   * Returns the plan for `date`, creating an empty one if the day has never
   * been opened. Defaults come from settings so "my usual day" is one tap.
   *
   * Runs in one read-write transaction: `date` is a unique index, so a
   * check-then-insert that is not atomic throws a ConstraintError when two
   * callers race (a double-tapped button, or two tabs open on the same day).
   */
  async ensure(date: DateKey, defaults?: Partial<DailyGoal>): Promise<DailyGoal> {
    return db.transaction('rw', db.dailyGoals, async () => {
      const existing = await db.dailyGoals.where('date').equals(date).first();
      if (existing) return existing;
      const created = makeDailyGoal(date, defaults);
      await db.dailyGoals.put(created);
      return created;
    });
  },

  async byDateRange(start: DateKey, end: DateKey): Promise<DailyGoal[]> {
    const rows = await db.dailyGoals.where('date').between(start, end, true, true).toArray();
    return rows.sort((a, b) => a.date.localeCompare(b.date));
  },

  async listRecent(limit = 60): Promise<DailyGoal[]> {
    const all = await db.dailyGoals.toArray();
    return all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
  },

  async addTask(date: DateKey, text: string, patch: Partial<DailyTask> = {}): Promise<void> {
    const goal = await this.ensure(date);
    await base.update(goal.id, { tasks: [...goal.tasks, makeTask({ text, ...patch })] });
  },

  async toggleTask(goalId: ID, taskId: ID, done: boolean): Promise<void> {
    const goal = await db.dailyGoals.get(goalId);
    if (!goal) return;
    await base.update(goalId, {
      tasks: goal.tasks.map((t) =>
        t.id === taskId ? { ...t, done, completedAt: done ? Date.now() : null } : t,
      ),
    });
  },

  async updateTask(goalId: ID, taskId: ID, patch: Partial<DailyTask>): Promise<void> {
    const goal = await db.dailyGoals.get(goalId);
    if (!goal) return;
    await base.update(goalId, {
      tasks: goal.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
    });
  },

  async removeTask(goalId: ID, taskId: ID): Promise<void> {
    const goal = await db.dailyGoals.get(goalId);
    if (!goal) return;
    await base.update(goalId, { tasks: goal.tasks.filter((t) => t.id !== taskId) });
  },
};
