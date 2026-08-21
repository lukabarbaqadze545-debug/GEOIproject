/**
 * Regression tests for check-then-insert races on unique indexes.
 *
 * `dailyGoals.date` and `reports.[kind+periodKey]` are unique. A non-atomic
 * "create if missing" throws a ConstraintError the moment two callers overlap —
 * which happens in practice from a double-tapped button, two open tabs, or
 * React's double-invoked effects in development.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { dailyRepo, reportsRepo, settingsRepo } from './repositories';
import { generateReport } from '@/reports/generate';
import { clearAllData } from './backup';

const EMPTY_SOURCE = {
  problems: [],
  sessions: [],
  mistakes: [],
  contests: [],
  dailyGoals: [],
  topics: [],
  upsolve: [],
};

beforeEach(async () => {
  await clearAllData();
});

describe('dailyRepo.ensure', () => {
  it('creates the plan once', async () => {
    const goal = await dailyRepo.ensure('2026-08-21');
    expect(goal.date).toBe('2026-08-21');
    expect(await db.dailyGoals.count()).toBe(1);
  });

  it('returns the existing plan instead of overwriting it', async () => {
    const first = await dailyRepo.ensure('2026-08-21', { title: 'Mine' });
    const second = await dailyRepo.ensure('2026-08-21', { title: 'Other' });
    expect(second.id).toBe(first.id);
    expect(second.title).toBe('Mine');
    expect(await db.dailyGoals.count()).toBe(1);
  });

  it('survives concurrent creation for the same day', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => dailyRepo.ensure('2026-08-21')),
    );
    const ids = new Set(results.map((r) => r.id));
    expect(ids.size).toBe(1);
    expect(await db.dailyGoals.count()).toBe(1);
  });
});

describe('reportsRepo.ensure', () => {
  it('creates the report once', async () => {
    const report = await reportsRepo.ensure('weekly', '2026-W34', () =>
      generateReport('weekly', '2026-W34', EMPTY_SOURCE),
    );
    expect(report.periodKey).toBe('2026-W34');
    expect(await db.reports.count()).toBe(1);
  });

  it('survives concurrent creation for the same period', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        reportsRepo.ensure('weekly', '2026-W34', () =>
          generateReport('weekly', '2026-W34', EMPTY_SOURCE),
        ),
      ),
    );
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await db.reports.count()).toBe(1);
  });

  it('keeps weekly and monthly reports for the same calendar span apart', async () => {
    await reportsRepo.ensure('weekly', '2026-W34', () =>
      generateReport('weekly', '2026-W34', EMPTY_SOURCE),
    );
    await reportsRepo.ensure('monthly', '2026-08', () =>
      generateReport('monthly', '2026-08', EMPTY_SOURCE),
    );
    expect(await db.reports.count()).toBe(2);
    expect((await reportsRepo.listByKind('weekly')).length).toBe(1);
    expect((await reportsRepo.listByKind('monthly')).length).toBe(1);
  });

  it('does not regenerate over written prose', async () => {
    const created = await reportsRepo.ensure('weekly', '2026-W34', () =>
      generateReport('weekly', '2026-W34', EMPTY_SOURCE),
    );
    await reportsRepo.update(created.id, {
      sections: created.sections.map((s, i) => (i === 0 ? { ...s, body: 'my writing' } : s)),
    });

    const again = await reportsRepo.ensure('weekly', '2026-W34', () =>
      generateReport('weekly', '2026-W34', EMPTY_SOURCE),
    );
    expect(again.sections[0]!.body).toBe('my writing');
  });
});

describe('settingsRepo.get', () => {
  it('never writes, so it is safe inside a Dexie live query', async () => {
    // Dexie runs a live query's body in a read-only transaction; a write there
    // throws ReadOnlyError and breaks every screen reading settings.
    expect(await db.settings.count()).toBe(0);

    const settings = await settingsRepo.get();
    expect(settings.id).toBe('settings');
    expect(settings.theme).toBe('dark');
    expect(await db.settings.count()).toBe(0);

    // The same call from inside an explicit read-only transaction must not throw.
    const inTransaction = await db.transaction('r', db.settings, () => settingsRepo.get());
    expect(inTransaction.id).toBe('settings');
  });

  it('ensure() creates the row exactly once', async () => {
    await settingsRepo.ensure();
    await settingsRepo.ensure();
    expect(await db.settings.count()).toBe(1);
  });

  it('merges stored values over defaults added by a later release', async () => {
    await settingsRepo.update({ displayName: 'Luka', dailyProblemTarget: 6 });
    const settings = await settingsRepo.get();
    expect(settings.displayName).toBe('Luka');
    expect(settings.dailyProblemTarget).toBe(6);
    // A field the stored row never had still comes back defined.
    expect(settings.backupReminderDays).toBe(14);
  });
});
