import { db } from '@/db/db';
import { createRepository } from './base';
import type { DateKey, ID, Topic } from '@/domain/types';

const base = createRepository<Topic>(db.topics);

export const topicsRepo = {
  ...base,

  /** Curriculum order: category first (seed order preserved), then `order`. */
  async listOrdered(): Promise<Topic[]> {
    const all = await db.topics.toArray();
    const categoryFirstSeen = new Map<string, number>();
    all.forEach((t) => {
      const seen = categoryFirstSeen.get(t.category);
      if (seen === undefined || t.order < seen) categoryFirstSeen.set(t.category, t.order);
    });
    return all.sort((a, b) => {
      const ca = categoryFirstSeen.get(a.category) ?? 0;
      const cb = categoryFirstSeen.get(b.category) ?? 0;
      if (ca !== cb) return ca - cb;
      if (a.category !== b.category) return a.category.localeCompare(b.category);
      if (a.order !== b.order) return a.order - b.order;
      return a.name.localeCompare(b.name);
    });
  },

  async categories(): Promise<string[]> {
    const all = await this.listOrdered();
    return [...new Set(all.map((t) => t.category))];
  },

  async markPracticed(topicId: ID, date: DateKey): Promise<void> {
    const topic = await db.topics.get(topicId);
    if (!topic) return;
    if (topic.lastPracticedAt && topic.lastPracticedAt >= date) return;
    await base.update(topicId, { lastPracticedAt: date });
  },

  async nextOrder(category: string): Promise<number> {
    const all = await db.topics.where('category').equals(category).toArray();
    return all.reduce((max, t) => Math.max(max, t.order), 0) + 10;
  },
};
