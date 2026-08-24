import { describe, expect, it } from 'vitest';
import { makeTimer } from '@/domain/factories';
import {
  INTERRUPTED_STALE_MS,
  RUNAWAY_SECONDS,
  checkpointTimer,
  elapsedSeconds,
  isIdleTimer,
  isUnbankedTimer,
  pauseTimer,
  reconcileInterrupted,
  reconcileRunaway,
  resetTimer,
  resumeTimer,
  setElapsed,
  startTimer,
  timerStartedAt,
} from './timer';

const T0 = 1_760_000_000_000;

describe('timer arithmetic', () => {
  it('reports zero for a fresh timer', () => {
    expect(elapsedSeconds(makeTimer(), T0)).toBe(0);
  });

  it('accumulates wall-clock time while running', () => {
    const running = startTimer(makeTimer(), T0);
    expect(elapsedSeconds(running, T0 + 90_000)).toBe(90);
  });

  it('freezes elapsed time on pause and resumes from there', () => {
    let timer = startTimer(makeTimer(), T0);
    timer = pauseTimer(timer, T0 + 60_000);
    expect(timer.running).toBe(false);
    expect(timer.accumulatedSeconds).toBe(60);
    // Time passing while paused must not count.
    expect(elapsedSeconds(timer, T0 + 600_000)).toBe(60);

    timer = resumeTimer(timer, T0 + 600_000);
    expect(elapsedSeconds(timer, T0 + 630_000)).toBe(90);
  });

  it('survives a reload: elapsed derives from the stored start instant', () => {
    const stored = startTimer(makeTimer(), T0);
    // Simulate the record coming back from IndexedDB an hour later.
    const rehydrated = { ...stored };
    expect(elapsedSeconds(rehydrated, T0 + 3_600_000)).toBe(3600);
  });

  it('never goes backwards when the system clock jumps back', () => {
    const running = startTimer(makeTimer({ accumulatedSeconds: 120 }), T0);
    expect(elapsedSeconds(running, T0 - 500_000)).toBe(120);
  });

  it('is idempotent when starting an already-running timer', () => {
    const running = startTimer(makeTimer(), T0);
    expect(startTimer(running, T0 + 50_000)).toBe(running);
  });

  it('is idempotent when pausing an already-paused timer', () => {
    const timer = makeTimer({ accumulatedSeconds: 30 });
    expect(pauseTimer(timer, T0)).toBe(timer);
  });

  it('resets to zero', () => {
    const running = startTimer(makeTimer({ accumulatedSeconds: 500 }), T0);
    const reset = resetTimer(running, T0);
    expect(elapsedSeconds(reset, T0 + 10_000)).toBe(0);
    expect(reset.running).toBe(false);
  });
});

describe('manual correction', () => {
  it('overrides elapsed time on a paused timer', () => {
    const timer = setElapsed(makeTimer({ accumulatedSeconds: 100 }), 2400, T0);
    expect(elapsedSeconds(timer, T0)).toBe(2400);
  });

  it('keeps counting from the corrected value when running', () => {
    const running = startTimer(makeTimer(), T0);
    const corrected = setElapsed(running, 1800, T0 + 30_000);
    expect(corrected.running).toBe(true);
    expect(elapsedSeconds(corrected, T0 + 90_000)).toBe(1860);
  });

  it('clamps negative corrections to zero', () => {
    expect(elapsedSeconds(setElapsed(makeTimer(), -50, T0), T0)).toBe(0);
  });
});

describe('runaway detection', () => {
  it('leaves a normal running timer alone', () => {
    const running = startTimer(makeTimer(), T0);
    const result = reconcileRunaway(running, T0 + 3_600_000);
    expect(result.runaway).toBe(false);
    expect(result.timer).toBe(running);
  });

  it('caps and pauses a timer left running overnight', () => {
    const running = startTimer(makeTimer(), T0);
    const fourteenHours = T0 + 14 * 3_600_000;
    const result = reconcileRunaway(running, fourteenHours);

    expect(result.runaway).toBe(true);
    expect(result.timer.running).toBe(false);
    expect(elapsedSeconds(result.timer, fourteenHours)).toBe(RUNAWAY_SECONDS);
    expect(result.discardedSeconds).toBe(14 * 3600 - RUNAWAY_SECONDS);
  });

  it('never flags a paused timer regardless of its stored total', () => {
    const paused = makeTimer({ accumulatedSeconds: 40 * 3600 });
    expect(reconcileRunaway(paused, T0).runaway).toBe(false);
  });
});

describe('checkpointing', () => {
  it('banks elapsed time without stopping the clock', () => {
    const running = startTimer(makeTimer(), T0);
    const checkpointed = checkpointTimer(running, T0 + 60_000);

    expect(checkpointed.running).toBe(true);
    expect(checkpointed.accumulatedSeconds).toBe(60);
    expect(checkpointed.lastStartedAt).toBe(T0 + 60_000);
  });

  it('does not change the elapsed reading', () => {
    const running = startTimer(makeTimer(), T0);
    const at = T0 + 90_000;

    expect(elapsedSeconds(checkpointTimer(running, at), at)).toBe(elapsedSeconds(running, at));
  });

  it('never double-counts when applied repeatedly', () => {
    // The exact failure mode a naive "add elapsed to accumulated" would have.
    let timer = startTimer(makeTimer(), T0);
    for (let i = 1; i <= 10; i++) {
      timer = checkpointTimer(timer, T0 + i * 60_000);
    }

    expect(timer.accumulatedSeconds).toBe(600);
    expect(elapsedSeconds(timer, T0 + 600_000)).toBe(600);
  });

  it('leaves a paused timer untouched', () => {
    const paused = pauseTimer(startTimer(makeTimer(), T0), T0 + 60_000);
    expect(checkpointTimer(paused, T0 + 120_000)).toBe(paused);
  });
});

describe('start instant', () => {
  it('stamps firstStartedAt on a fresh run', () => {
    expect(startTimer(makeTimer(), T0).firstStartedAt).toBe(T0);
  });

  it('keeps the original instant across pause and resume', () => {
    const started = startTimer(makeTimer(), T0);
    const paused = pauseTimer(started, T0 + 60_000);
    const resumed = resumeTimer(paused, T0 + 300_000);

    expect(resumed.firstStartedAt).toBe(T0);
    expect(timerStartedAt(resumed)).toBe(T0);
  });

  it('falls back for rows written before the field existed', () => {
    const legacy = { ...makeTimer({ createdAt: T0 }), firstStartedAt: undefined };
    expect(timerStartedAt(legacy)).toBe(T0);
  });

  it('clears the instant on reset', () => {
    expect(resetTimer(startTimer(makeTimer(), T0), T0 + 1000).firstStartedAt).toBeNull();
  });
});

describe('unbanked detection', () => {
  it('treats a fresh timer as idle', () => {
    expect(isIdleTimer(makeTimer())).toBe(true);
    expect(isUnbankedTimer(makeTimer())).toBe(false);
  });

  it('treats a running timer as unbanked', () => {
    expect(isUnbankedTimer(startTimer(makeTimer(), T0))).toBe(true);
  });

  it('treats a PAUSED timer holding time as unbanked', () => {
    // The heart of the lost-session bug: this is the state the old UI hid.
    const paused = pauseTimer(startTimer(makeTimer(), T0), T0 + 105 * 60_000);

    expect(paused.running).toBe(false);
    expect(isUnbankedTimer(paused)).toBe(true);
    expect(isIdleTimer(paused)).toBe(false);
  });
});

describe('interrupted session recovery', () => {
  it('ignores a timer whose row was touched recently', () => {
    const running = { ...startTimer(makeTimer(), T0), updatedAt: T0 };
    const result = reconcileInterrupted(running, T0 + INTERRUPTED_STALE_MS - 1);

    expect(result.interrupted).toBe(false);
    expect(result.timer).toBe(running);
  });

  it('freezes a stale running timer at its last checkpoint', () => {
    // 40 minutes were checkpointed, then the browser was shut for 3 hours.
    const checkpointed = {
      ...startTimer(makeTimer(), T0),
      accumulatedSeconds: 2400,
      lastStartedAt: T0,
      updatedAt: T0,
    };
    const result = reconcileInterrupted(checkpointed, T0 + 180 * 60_000);

    expect(result.interrupted).toBe(true);
    expect(result.timer.running).toBe(false);
    expect(result.timer.accumulatedSeconds).toBe(2400);
    expect(result.gapSeconds).toBe(180 * 60);
  });

  it('never invents the time the app was closed', () => {
    const checkpointed = {
      ...startTimer(makeTimer(), T0),
      accumulatedSeconds: 600,
      lastStartedAt: T0,
      updatedAt: T0,
    };
    const naive = elapsedSeconds(checkpointed, T0 + 86_400_000);
    const result = reconcileInterrupted(checkpointed, T0 + 86_400_000);

    expect(naive).toBeGreaterThan(86_000);
    expect(elapsedSeconds(result.timer, T0 + 86_400_000)).toBe(600);
  });

  it('reports no gap for a timer that was already paused', () => {
    const paused = pauseTimer(startTimer(makeTimer(), T0), T0 + 600_000);
    const result = reconcileInterrupted(paused, T0 + 86_400_000);

    expect(result.interrupted).toBe(true);
    expect(result.gapSeconds).toBe(0);
    expect(result.timer.accumulatedSeconds).toBe(600);
  });

  it('ignores an idle timer no matter how old', () => {
    expect(reconcileInterrupted(makeTimer({ updatedAt: T0 }), T0 + 86_400_000).interrupted).toBe(
      false,
    );
  });
});
