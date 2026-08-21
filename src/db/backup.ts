/**
 * Backup, restore and reset.
 *
 * The JSON envelope is versioned and self-describing so a file exported today
 * can still be read by a much later build. `importBackup` supports two modes:
 *  - `replace` wipes local data and installs the file (a true restore);
 *  - `merge` keeps both sides, resolving per-record conflicts by `updatedAt`.
 * Merge is also the conflict rule a future cloud sync would use, which is why
 * it lives here rather than in a screen.
 */
import { APP_VERSION, BACKUP_VERSION, db } from './db';
import type { BackupFile } from '@/domain/types';
import { makeSettings } from '@/domain/factories';

const TABLES = [
  'problems',
  'topics',
  'dailyGoals',
  'sessions',
  'timers',
  'contests',
  'upsolve',
  'mistakes',
  'reports',
  'docs',
  'folders',
  'settings',
] as const;

type TableName = (typeof TABLES)[number];

export async function exportBackup(): Promise<BackupFile> {
  const [problems, topics, dailyGoals, sessions, timers, contests, upsolve, mistakes, reports, docs, folders, settings] =
    await Promise.all([
      db.problems.toArray(),
      db.topics.toArray(),
      db.dailyGoals.toArray(),
      db.sessions.toArray(),
      db.timers.toArray(),
      db.contests.toArray(),
      db.upsolve.toArray(),
      db.mistakes.toArray(),
      db.reports.toArray(),
      db.docs.toArray(),
      db.folders.toArray(),
      db.settings.toArray(),
    ]);

  const data = {
    problems,
    topics,
    dailyGoals,
    sessions,
    timers,
    contests,
    upsolve,
    mistakes,
    reports,
    docs,
    folders,
    settings,
  };

  return {
    format: 'geoi-training-os-backup',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    counts: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])),
    data,
  };
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  file: BackupFile | null;
  counts: Record<string, number>;
}

/**
 * Validates an untrusted parsed JSON value. Unknown tables are ignored with a
 * warning rather than rejected, so a backup from a *newer* app version can
 * still be partially restored instead of failing outright.
 */
export function validateBackup(value: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof value !== 'object' || value === null) {
    return { ok: false, errors: ['The file does not contain a JSON object.'], warnings, file: null, counts: {} };
  }

  const candidate = value as Partial<BackupFile> & { data?: Record<string, unknown> };

  if (candidate.format !== 'geoi-training-os-backup') {
    errors.push('This file is not a GEOI Training OS backup.');
  }
  if (typeof candidate.version !== 'number') {
    errors.push('The backup is missing a version number.');
  } else if (candidate.version > BACKUP_VERSION) {
    warnings.push(
      `The backup was written by a newer version of the app (format v${candidate.version}). Unknown fields will be kept as-is.`,
    );
  }
  if (typeof candidate.data !== 'object' || candidate.data === null) {
    errors.push('The backup contains no data section.');
  }

  const counts: Record<string, number> = {};
  if (candidate.data) {
    for (const [key, rows] of Object.entries(candidate.data)) {
      if (!TABLES.includes(key as TableName)) {
        warnings.push(`Ignoring unknown data section "${key}".`);
        continue;
      }
      if (!Array.isArray(rows)) {
        errors.push(`Section "${key}" is not a list.`);
        continue;
      }
      const bad = rows.filter((r) => typeof r !== 'object' || r === null || typeof (r as { id?: unknown }).id !== 'string');
      if (bad.length) errors.push(`Section "${key}" has ${bad.length} record(s) without an id.`);
      counts[key] = rows.length;
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    file: errors.length === 0 ? (candidate as BackupFile) : null,
    counts,
  };
}

export interface ImportResult {
  imported: Record<string, number>;
  skipped: Record<string, number>;
  mode: 'replace' | 'merge';
}

interface Stamped {
  id: string;
  updatedAt?: number;
}

export async function importBackup(
  file: BackupFile,
  mode: 'replace' | 'merge' = 'replace',
): Promise<ImportResult> {
  const imported: Record<string, number> = {};
  const skipped: Record<string, number> = {};

  await db.transaction(
    'rw',
    [db.problems, db.topics, db.dailyGoals, db.sessions, db.timers, db.contests, db.upsolve, db.mistakes, db.reports, db.docs, db.folders, db.settings],
    async () => {
      for (const name of TABLES) {
        const table = db[name] as unknown as {
          clear(): Promise<void>;
          bulkPut(rows: unknown[]): Promise<unknown>;
          get(id: string): Promise<Stamped | undefined>;
        };
        const rows = (file.data as Record<string, Stamped[]>)[name] ?? [];

        if (mode === 'replace') {
          await table.clear();
          if (rows.length) await table.bulkPut(rows);
          imported[name] = rows.length;
          skipped[name] = 0;
          continue;
        }

        // Merge: newest write wins, per record.
        let put = 0;
        let skip = 0;
        const toWrite: Stamped[] = [];
        for (const row of rows) {
          const existing = await table.get(row.id);
          if (!existing || (row.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
            toWrite.push(row);
            put += 1;
          } else {
            skip += 1;
          }
        }
        if (toWrite.length) await table.bulkPut(toWrite);
        imported[name] = put;
        skipped[name] = skip;
      }
    },
  );

  // A restored settings row must keep the singleton key.
  const settings = await db.settings.get('settings');
  if (!settings) await db.settings.put(makeSettings());

  return { imported, skipped, mode };
}

/** Wipes everything. The caller is responsible for confirming with the user. */
export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.problems, db.topics, db.dailyGoals, db.sessions, db.timers, db.contests, db.upsolve, db.mistakes, db.reports, db.docs, db.folders, db.settings],
    async () => {
      for (const name of TABLES) {
        await (db[name] as unknown as { clear(): Promise<void> }).clear();
      }
    },
  );
}

export function backupFileName(date = new Date()): string {
  const stamp = date.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `geoi-training-backup-${stamp}.json`;
}
