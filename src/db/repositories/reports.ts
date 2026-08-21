import { db } from '@/db/db';
import { createRepository } from './base';
import type { Report, ReportKind } from '@/domain/types';

const base = createRepository<Report>(db.reports);

export const reportsRepo = {
  ...base,

  byPeriod(kind: ReportKind, periodKey: string): Promise<Report | undefined> {
    return db.reports.where('[kind+periodKey]').equals([kind, periodKey]).first();
  },

  async listByKind(kind: ReportKind): Promise<Report[]> {
    const rows = await db.reports.where('kind').equals(kind).toArray();
    return rows.sort((a, b) => b.periodKey.localeCompare(a.periodKey));
  },

  /**
   * Returns the report for a period, creating it only if none exists.
   *
   * The check and the insert run in one read-write transaction because
   * `[kind+periodKey]` is a unique index: two concurrent "create if missing"
   * calls — which React's double-invoked effects in development produce
   * reliably — would otherwise make the second one throw a ConstraintError.
   */
  async ensure(kind: ReportKind, periodKey: string, create: () => Report): Promise<Report> {
    return db.transaction('rw', db.reports, async () => {
      const existing = await db.reports.where('[kind+periodKey]').equals([kind, periodKey]).first();
      if (existing) return existing;
      const created = create();
      await db.reports.put(created);
      return created;
    });
  },
};
