/**
 * Pure timer arithmetic.
 *
 * Elapsed time is derived from wall-clock, never from an interval counter, so
 * a backgrounded tab, a locked phone or a closed laptop all resume correctly.
 * The React layer only re-renders on a tick; it never *owns* the number.
 */
import type { TimerRecord } from '@/domain/types';

/** A timer left running longer than this was almost certainly forgotten. */
export const RUNAWAY_SECONDS = 6 * 60 * 60;

export function elapsedSeconds(timer: TimerRecord, now: number = Date.now()): number {
  if (!timer.running || timer.lastStartedAt === null) {
    return Math.max(0, Math.round(timer.accumulatedSeconds));
  }
  // A backwards clock (timezone change, NTP correction) must not subtract time.
  const delta = Math.max(0, now - timer.lastStartedAt);
  return Math.max(0, Math.round(timer.accumulatedSeconds + delta / 1000));
}

export function startTimer(timer: TimerRecord, now: number = Date.now()): TimerRecord {
  if (timer.running) return timer;
  return { ...timer, running: true, lastStartedAt: now, updatedAt: now };
}

/** Folds the running span into `accumulatedSeconds` and stops the clock. */
export function pauseTimer(timer: TimerRecord, now: number = Date.now()): TimerRecord {
  if (!timer.running) return timer;
  return {
    ...timer,
    running: false,
    lastStartedAt: null,
    accumulatedSeconds: elapsedSeconds(timer, now),
    updatedAt: now,
  };
}

export const resumeTimer = startTimer;

export function resetTimer(timer: TimerRecord, now: number = Date.now()): TimerRecord {
  return { ...timer, running: false, lastStartedAt: null, accumulatedSeconds: 0, updatedAt: now };
}

/** Manual correction, e.g. "I actually spent 40 minutes". Keeps run state. */
export function setElapsed(timer: TimerRecord, seconds: number, now: number = Date.now()): TimerRecord {
  const clamped = Math.max(0, Math.round(seconds));
  return {
    ...timer,
    accumulatedSeconds: clamped,
    lastStartedAt: timer.running ? now : null,
    updatedAt: now,
  };
}

/**
 * Detects a timer that was left running across a long absence. Returns the
 * capped, paused timer plus how much time was discarded, so the UI can tell
 * the user rather than silently logging a 14-hour "study session".
 */
export function reconcileRunaway(
  timer: TimerRecord,
  now: number = Date.now(),
  limit: number = RUNAWAY_SECONDS,
): { timer: TimerRecord; runaway: boolean; discardedSeconds: number } {
  const elapsed = elapsedSeconds(timer, now);
  if (!timer.running || elapsed <= limit) return { timer, runaway: false, discardedSeconds: 0 };
  return {
    timer: { ...timer, running: false, lastStartedAt: null, accumulatedSeconds: limit, updatedAt: now },
    runaway: true,
    discardedSeconds: elapsed - limit,
  };
}
