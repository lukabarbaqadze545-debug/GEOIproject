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

/** How often a running timer banks a checkpoint into IndexedDB. */
export const CHECKPOINT_INTERVAL_MS = 30_000;

/**
 * A running timer whose row has not been touched for longer than this at app
 * start was not being watched by any open tab — the browser was closed, or the
 * page was killed. Three checkpoint intervals, so an ordinary refresh (which
 * costs at most one missed checkpoint) is never mistaken for an interruption.
 */
export const INTERRUPTED_STALE_MS = 3 * CHECKPOINT_INTERVAL_MS;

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
  return {
    ...timer,
    running: true,
    lastStartedAt: now,
    // Resuming keeps the original start instant; a fresh run stamps a new one.
    firstStartedAt: timer.accumulatedSeconds > 0 ? (timer.firstStartedAt ?? now) : now,
    updatedAt: now,
  };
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
  return {
    ...timer,
    running: false,
    lastStartedAt: null,
    accumulatedSeconds: 0,
    firstStartedAt: null,
    updatedAt: now,
  };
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

/**
 * Folds the running span into `accumulatedSeconds` *without* stopping the
 * clock, and restarts the wall-clock window from `now`.
 *
 * This is the crash-safety net: between checkpoints the timestamp arithmetic is
 * still authoritative (so nothing drifts), but if the tab is killed the stored
 * row already holds everything up to the last checkpoint. Because the window is
 * reset at the same time as the total is banked, calling this repeatedly can
 * never double-count.
 */
export function checkpointTimer(timer: TimerRecord, now: number = Date.now()): TimerRecord {
  if (!timer.running || timer.lastStartedAt === null) return timer;
  return {
    ...timer,
    accumulatedSeconds: elapsedSeconds(timer, now),
    lastStartedAt: now,
    updatedAt: now,
  };
}

/**
 * When this run began, for display. Prefers the explicit `firstStartedAt`, then
 * the current run window, then falls back to the row's creation — rows written
 * before `firstStartedAt` existed still produce a sensible instant.
 */
export function timerStartedAt(timer: TimerRecord): number {
  return timer.firstStartedAt ?? timer.lastStartedAt ?? timer.createdAt;
}

/** A timer the user has not started, or has stopped down to nothing. */
export function isIdleTimer(timer: TimerRecord): boolean {
  return !timer.running && timer.accumulatedSeconds <= 0;
}

/**
 * A timer holding time that has not yet been banked into a `StudySession`.
 *
 * This is the predicate the UI must key off — *not* `running`. A paused timer
 * still owns the user's minutes, so hiding it (as the old active-timer strip
 * did) strands them where no Stop button can reach.
 */
export function isUnbankedTimer(timer: TimerRecord): boolean {
  return timer.running || timer.accumulatedSeconds > 0;
}

/**
 * Detects a session that was interrupted rather than paused — the app was gone
 * while the timer was still nominally running.
 *
 * The wall-clock delta since `lastStartedAt` would happily count the hours the
 * browser was *shut* as study time. That is the one place where trusting
 * timestamps blindly invents work the user never did, so the span since the
 * last checkpoint is reported separately as `gapSeconds` instead of being
 * banked. What survives is `accumulatedSeconds`: the time some tab was
 * demonstrably open and checkpointing.
 *
 * Nothing is deleted here — the timer is only frozen at its last known-good
 * total so the user can Resume or Finish it deliberately.
 */
export function reconcileInterrupted(
  timer: TimerRecord,
  now: number = Date.now(),
  staleMs: number = INTERRUPTED_STALE_MS,
): { timer: TimerRecord; interrupted: boolean; gapSeconds: number } {
  const unchanged = { timer, interrupted: false, gapSeconds: 0 };
  if (!isUnbankedTimer(timer)) return unchanged;
  if (now - timer.updatedAt <= staleMs) return unchanged;

  const banked = Math.max(0, Math.round(timer.accumulatedSeconds));
  const gapSeconds = timer.running ? Math.max(0, elapsedSeconds(timer, now) - banked) : 0;
  return {
    timer: { ...timer, running: false, lastStartedAt: null, accumulatedSeconds: banked, updatedAt: now },
    interrupted: true,
    gapSeconds,
  };
}
