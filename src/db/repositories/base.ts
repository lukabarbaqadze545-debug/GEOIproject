/**
 * Shared repository plumbing.
 *
 * Repositories are the only code allowed to touch Dexie tables. Keeping the
 * surface small (`list / get / create / update / remove`) is what makes a
 * future remote-sync implementation a swap of this file rather than a rewrite
 * of every feature.
 */
import type { Table } from 'dexie';
import type { BaseRecord } from '@/domain/types';

export function touch<T extends BaseRecord>(record: T): T {
  return { ...record, updatedAt: Date.now() };
}

export interface Repository<T extends BaseRecord> {
  table: Table<T, string>;
  all(): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  put(record: T): Promise<T>;
  putMany(records: T[]): Promise<void>;
  update(id: string, patch: Partial<T>): Promise<T | undefined>;
  remove(id: string): Promise<void>;
  removeMany(ids: string[]): Promise<void>;
  count(): Promise<number>;
  clear(): Promise<void>;
}

export function createRepository<T extends BaseRecord>(table: Table<T, string>): Repository<T> {
  return {
    table,
    all: () => table.toArray(),
    get: (id) => table.get(id),
    async put(record) {
      const next = touch(record);
      await table.put(next);
      return next;
    },
    async putMany(records) {
      if (!records.length) return;
      await table.bulkPut(records.map(touch));
    },
    async update(id, patch) {
      const current = await table.get(id);
      if (!current) return undefined;
      const next = touch({ ...current, ...patch, id: current.id } as T);
      await table.put(next);
      return next;
    },
    remove: (id) => table.delete(id),
    async removeMany(ids) {
      if (!ids.length) return;
      await table.bulkDelete(ids);
    },
    count: () => table.count(),
    async clear() {
      await table.clear();
    },
  };
}
