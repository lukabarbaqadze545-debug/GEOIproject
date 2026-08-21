import { describe, expect, it } from 'vitest';
import { makeTimer } from '@/domain/factories';
import {
  RUNAWAY_SECONDS,
  elapsedSeconds,
  pauseTimer,
  reconcileRunaway,
  resetTimer,
  resumeTimer,
  setElapsed,
  startTimer,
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
