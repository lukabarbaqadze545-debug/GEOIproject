/**
 * IndexedDB schema.
 *
 * The Dexie version number is the *storage* schema version. Bumping it is how
 * future releases add tables/indexes; `.upgrade()` blocks backfill existing
 * rows so a user who has been logging for months never loses data on update.
 * Nothing outside `src/db` should import Dexie directly — repositories are the
 * seam a cloud sync layer would slot into later.
 */
import Dexie, { type Table } from 'dexie';
import type {
  Contest,
  DailyGoal,
  Doc,
  DocFolder,
  Mistake,
  Problem,
  Report,
  Settings,
  StudySession,
  TimerRecord,
  Topic,
  UpsolveItem,
} from '@/domain/types';

export const APP_VERSION = '1.0.0';
/** Version stamped into JSON backups; bump when the export shape changes. */
export const BACKUP_VERSION = 1;

export class TrainingDB extends Dexie {
  problems!: Table<Problem, string>;
  topics!: Table<Topic, string>;
  dailyGoals!: Table<DailyGoal, string>;
  sessions!: Table<StudySession, string>;
  timers!: Table<TimerRecord, string>;
  contests!: Table<Contest, string>;
  upsolve!: Table<UpsolveItem, string>;
  mistakes!: Table<Mistake, string>;
  reports!: Table<Report, string>;
  docs!: Table<Doc, string>;
  folders!: Table<DocFolder, string>;
  settings!: Table<Settings, string>;

  constructor(name = 'geoi-training-os') {
    super(name);

    this.version(1).stores({
      problems: 'id, dateAttempted, topicId, result, difficulty, source, needsRevision, contestId, updatedAt',
      topics: 'id, name, category, status, order, updatedAt',
      dailyGoals: 'id, &date, updatedAt',
      sessions: 'id, date, kind, topicId, problemId, contestId, startedAt',
      timers: 'id, kind, running, problemId, contestId',
      contests: 'id, date, status, updatedAt',
      upsolve: 'id, contestId, done, updatedAt',
      mistakes: 'id, date, category, problemId, topicId, resolved, severity, updatedAt',
      reports: 'id, kind, &[kind+periodKey], periodKey, updatedAt',
      docs: 'id, title, folderId, updatedAt, pinned',
      folders: 'id, name, order',
      settings: 'id',
    });
  }
}

export const db = new TrainingDB();

/**
 * Opens the database, surfacing the two failure modes that actually happen in
 * the field: private-browsing storage denial, and an older app version meeting
 * a newer schema (user has the app open in two tabs mid-deploy).
 */
export async function openDatabase(): Promise<{ ok: true } | { ok: false; reason: string }> {
  try {
    await db.open();
    return { ok: true };
  } catch (err) {
    const e = err as { name?: string; message?: string };
    if (e.name === 'VersionError') {
      return {
        ok: false,
        reason:
          'ეს ჩანართი აპლიკაციის უფრო ძველ ვერსიას იყენებს, ვიდრე შენახული მონაცემები მოითხოვს. დახურე სხვა ჩანართები და გადატვირთე.',
      };
    }
    if (e.name === 'SecurityError' || e.name === 'InvalidStateError' || e.name === 'QuotaExceededError') {
      return {
        ok: false,
        reason:
          'საცავი მიუწვდომელია. პრივატული/ინკოგნიტო რეჟიმი და დაბლოკილი საიტის მონაცემები ხელს უშლის შენი სასწავლო ჩანაწერების შენახვას.',
      };
    }
    return { ok: false, reason: e.message ?? 'ლოკალური საცავის გახსნა ვერ მოხერხდა.' };
  }
}

/** Asks the browser to keep our data out of automatic eviction. */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  try {
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
  try {
    const est = await navigator.storage.estimate();
    return { usage: est.usage ?? 0, quota: est.quota ?? 0 };
  } catch {
    return null;
  }
}
