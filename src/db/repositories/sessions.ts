import { db } from '@/db/db';
import { createRepository } from './base';
import { makeSession } from '@/domain/factories';
import type { DateKey, ID, SessionKind, StudySession } from '@/domain/types';

const base = createRepository<StudySession>(db.sessions);

export const sessionsRepo = {
  ...base,

  async byDateRange(start: DateKey, end: DateKey): Promise<StudySession[]> {
    const rows = await db.sessions.where('date').between(start, end, true, true).toArray();
    return rows.sort((a, b) => a.startedAt - b.startedAt);
  },

  byDate(date: DateKey): Promise<StudySession[]> {
    return db.sessions.where('date').equals(date).toArray();
  },

  async log(
    seconds: number,
    opts: {
      kind: SessionKind;
      date: DateKey;
      label?: string;
      topicId?: ID | null;
      problemId?: ID | null;
      contestId?: ID | null;
      startedAt?: number;
      /** Real wall-clock end. Defaults to `startedAt + seconds`, which is only
       *  right for an uninterrupted run — a paused/resumed timer passes both. */
      endedAt?: number;
      manual?: boolean;
      note?: string;
    },
  ): Promise<StudySession | null> {
    // A one-second tap is noise, not focused study.
    if (seconds < 2) return null;
    const session = makeSession({
      seconds: Math.round(seconds),
      kind: opts.kind,
      date: opts.date,
      label: opts.label ?? '',
      topicId: opts.topicId ?? null,
      problemId: opts.problemId ?? null,
      contestId: opts.contestId ?? null,
      startedAt: opts.startedAt ?? Date.now() - seconds * 1000,
      ...(opts.endedAt !== undefined ? { endedAt: opts.endedAt } : {}),
      manual: opts.manual ?? false,
      note: opts.note ?? '',
    });
    await db.sessions.put(session);
    return session;
  },

  async totalSecondsForDate(date: DateKey): Promise<number> {
    const rows = await this.byDate(date);
    return rows.reduce((sum, s) => sum + s.seconds, 0);
  },
};
