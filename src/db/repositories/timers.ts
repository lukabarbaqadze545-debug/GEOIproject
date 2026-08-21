/**
 * Timer persistence. A timer row is created per target (a problem, a contest,
 * or free study) and survives reloads; stopping it converts the elapsed time
 * into a `StudySession` and, for problems, into tracked solve time.
 */
import { db } from '@/db/db';
import { createRepository } from './base';
import { makeTimer } from '@/domain/factories';
import { elapsedSeconds, pauseTimer, reconcileRunaway, setElapsed, startTimer } from '@/lib/timer';
import { todayKey } from '@/lib/date';
import type { ID, SessionKind, TimerRecord } from '@/domain/types';
import { sessionsRepo } from './sessions';
import { problemsRepo } from './problems';

const base = createRepository<TimerRecord>(db.timers);

export interface TimerTarget {
  kind: SessionKind;
  label: string;
  problemId?: ID | null;
  contestId?: ID | null;
  topicId?: ID | null;
}

function matches(timer: TimerRecord, target: TimerTarget): boolean {
  if (target.problemId) return timer.problemId === target.problemId;
  if (target.contestId) return timer.contestId === target.contestId;
  return timer.problemId === null && timer.contestId === null && timer.kind === target.kind;
}

export const timersRepo = {
  ...base,

  async list(): Promise<TimerRecord[]> {
    const all = await db.timers.toArray();
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  },

  async find(target: TimerTarget): Promise<TimerRecord | undefined> {
    const all = await db.timers.toArray();
    return all.find((t) => matches(t, target));
  },

  async ensure(target: TimerTarget): Promise<TimerRecord> {
    const existing = await this.find(target);
    if (existing) return existing;
    const created = makeTimer({
      kind: target.kind,
      label: target.label,
      problemId: target.problemId ?? null,
      contestId: target.contestId ?? null,
      topicId: target.topicId ?? null,
      startedDate: todayKey(),
    });
    await db.timers.put(created);
    return created;
  },

  /** Only one timer runs at a time — starting one pauses every other. */
  async start(id: ID): Promise<TimerRecord | undefined> {
    const timer = await db.timers.get(id);
    if (!timer) return undefined;
    const now = Date.now();
    const others = (await db.timers.toArray()).filter((t) => t.id !== id && t.running);
    const next = startTimer(timer, now);
    await db.transaction('rw', db.timers, async () => {
      if (others.length) await db.timers.bulkPut(others.map((t) => pauseTimer(t, now)));
      await db.timers.put(next);
    });
    return next;
  },

  async pause(id: ID): Promise<TimerRecord | undefined> {
    const timer = await db.timers.get(id);
    if (!timer) return undefined;
    const next = pauseTimer(timer, Date.now());
    await db.timers.put(next);
    return next;
  },

  async setSeconds(id: ID, seconds: number): Promise<TimerRecord | undefined> {
    const timer = await db.timers.get(id);
    if (!timer) return undefined;
    const next = setElapsed(timer, seconds, Date.now());
    await db.timers.put(next);
    return next;
  },

  /**
   * Ends a timer: writes a study session, adds the time to the problem when the
   * timer is attached to one, and removes the timer row.
   * Returns the seconds that were banked.
   */
  async stop(id: ID, opts: { note?: string; discard?: boolean } = {}): Promise<number> {
    const timer = await db.timers.get(id);
    if (!timer) return 0;
    const now = Date.now();
    const seconds = elapsedSeconds(timer, now);

    if (opts.discard || seconds < 2) {
      await db.timers.delete(id);
      return 0;
    }

    await sessionsRepo.log(seconds, {
      kind: timer.kind,
      date: todayKey(),
      label: timer.label,
      topicId: timer.topicId,
      problemId: timer.problemId,
      contestId: timer.contestId,
      startedAt: now - seconds * 1000,
      note: opts.note ?? '',
    });

    if (timer.problemId) await problemsRepo.addTime(timer.problemId, seconds);

    await db.timers.delete(id);
    return seconds;
  },

  /**
   * Run at app start: caps timers that were left running for an implausible
   * stretch. Returns the ones that were capped so the UI can say so.
   */
  async reconcileAll(): Promise<{ timer: TimerRecord; discardedSeconds: number }[]> {
    const all = await db.timers.toArray();
    const now = Date.now();
    const capped: { timer: TimerRecord; discardedSeconds: number }[] = [];
    for (const t of all) {
      const result = reconcileRunaway(t, now);
      if (result.runaway) {
        await db.timers.put(result.timer);
        capped.push({ timer: result.timer, discardedSeconds: result.discardedSeconds });
      }
    }
    return capped;
  },
};
