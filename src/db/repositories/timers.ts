/**
 * Timer persistence. A timer row is created per target (a problem, a contest,
 * or free study) and survives reloads; stopping it converts the elapsed time
 * into a `StudySession` and, for problems, into tracked solve time.
 */
import { db } from '@/db/db';
import { createRepository } from './base';
import { makeTimer } from '@/domain/factories';
import {
  checkpointTimer,
  elapsedSeconds,
  isIdleTimer,
  isUnbankedTimer,
  pauseTimer,
  reconcileInterrupted,
  reconcileRunaway,
  setElapsed,
  startTimer,
  timerStartedAt,
} from '@/lib/timer';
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
    // A row is reused across days (`ensure` matches by target, not by date), so
    // a run that begins from idle re-stamps the day it belongs to. Resuming a
    // timer that already holds time keeps the original day — see `stop`.
    const fresh = isIdleTimer(timer);
    const next = {
      ...startTimer(timer, now),
      ...(fresh ? { startedDate: todayKey() } : {}),
    };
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
   * Banks the elapsed time so far *without* stopping the clock.
   *
   * Called on a slow interval and whenever the page is hidden, so a browser
   * that is closed or killed mid-session loses at most the seconds since the
   * last checkpoint instead of the whole session. Timestamps stay
   * authoritative in between; this only moves the same number from
   * "derived from `lastStartedAt`" to "stored in `accumulatedSeconds`".
   */
  async checkpoint(id: ID): Promise<TimerRecord | undefined> {
    const timer = await db.timers.get(id);
    if (!timer?.running) return timer;
    const next = checkpointTimer(timer, Date.now());
    await db.timers.put(next);
    return next;
  },

  /** Every timer still holding unbanked time, newest run first. */
  async unbanked(): Promise<TimerRecord[]> {
    const all = await db.timers.toArray();
    return all.filter(isUnbankedTimer).sort((a, b) => timerStartedAt(b) - timerStartedAt(a));
  },

  /**
   * Ends a timer: writes a study session, adds the time to the problem when the
   * timer is attached to one, and removes the timer row.
   * Returns the seconds that were banked.
   *
   * **Idempotent.** The read, the session write and the row delete all happen
   * inside one transaction, so a double-tapped Stop (or two tabs stopping the
   * same timer) banks the time exactly once — the second call finds no row and
   * returns 0.
   *
   * **Midnight rule.** The session is filed under `timer.startedDate`, the day
   * the run began, *not* the day it ended. `DailyGoal` is one plan per calendar
   * day with a target attached, so a session begun at 23:40 belongs to the day
   * the user sat down to study; moving it to tomorrow would silently empty the
   * day they were working on. The time is never split across two days.
   */
  async stop(id: ID, opts: { note?: string; discard?: boolean } = {}): Promise<number> {
    return db.transaction('rw', db.timers, db.sessions, db.problems, async () => {
      const timer = await db.timers.get(id);
      if (!timer) return 0;
      const now = Date.now();
      const seconds = elapsedSeconds(timer, now);

      // Delete first: inside the transaction this claims the row, so a
      // concurrent stop can no longer read it and write a second session.
      await db.timers.delete(id);

      if (opts.discard || seconds < 2) return 0;

      await sessionsRepo.log(seconds, {
        kind: timer.kind,
        date: timer.startedDate || todayKey(),
        label: timer.label,
        topicId: timer.topicId,
        problemId: timer.problemId,
        contestId: timer.contestId,
        startedAt: timerStartedAt(timer),
        endedAt: now,
        note: opts.note ?? '',
      });

      if (timer.problemId) await problemsRepo.addTime(timer.problemId, seconds);

      return seconds;
    });
  },

  /**
   * Run once at app start. Two different failure modes, both of which used to
   * end with the user's minutes silently stuck in a row nothing could reach:
   *
   *  - `capped`: left running for an implausible stretch *while the app was
   *    open*, so the elapsed time is real but almost certainly unattended.
   *  - `interrupted`: the app itself was gone (browser closed, tab killed).
   *    Frozen at the last checkpoint; the caller offers Resume or Finish.
   */
  async reconcileAll(): Promise<{
    capped: { timer: TimerRecord; discardedSeconds: number }[];
    interrupted: { timer: TimerRecord; gapSeconds: number }[];
  }> {
    const all = await db.timers.toArray();
    const now = Date.now();
    const capped: { timer: TimerRecord; discardedSeconds: number }[] = [];
    const interrupted: { timer: TimerRecord; gapSeconds: number }[] = [];

    for (const t of all) {
      const runaway = reconcileRunaway(t, now);
      if (runaway.runaway) {
        await db.timers.put(runaway.timer);
        capped.push({ timer: runaway.timer, discardedSeconds: runaway.discardedSeconds });
        continue;
      }
      const stale = reconcileInterrupted(t, now);
      if (stale.interrupted) {
        await db.timers.put(stale.timer);
        interrupted.push({ timer: stale.timer, gapSeconds: stale.gapSeconds });
      }
    }
    return { capped, interrupted };
  },
};
