/**
 * Regression tests for the lost study session.
 *
 * The reported bug: roughly 105 minutes were studied, but Daily kept showing
 * `0 / 4h`. The arithmetic in `lib/timer` was never at fault — it has always
 * been timestamp-based. The time was lost at the lifecycle layer:
 *
 *  - `TimerProvider.active` meant "the *running* timer", and the timer strip
 *    (the only Stop control a study timer had anywhere) rendered only when it
 *    was set. Pausing therefore unmounted the sole way to bank the time.
 *  - `timersRepo.stop` was the one path that turns a `TimerRecord` into a
 *    `StudySession`, and `computeDayProgress` sums *only* sessions. So a paused
 *    timer's minutes sat in an unreachable row and never reached Daily.
 *
 * These tests pin the persistence contract that makes that impossible: elapsed
 * time survives every interruption, lands on the right day, and is banked
 * exactly once.
 */
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from './db';
import { clearAllData } from './backup';
import { sessionsRepo, timersRepo } from './repositories';
import { makeProblem, makeSession } from '@/domain/factories';
import { elapsedSeconds, isUnbankedTimer, INTERRUPTED_STALE_MS } from '@/lib/timer';
import { computeDayProgress } from '@/analytics/stats';
import { makeDailyGoal } from '@/domain/factories';

const MINUTE = 60_000;
const START = new Date('2026-08-24T14:20:00').getTime();

/** Advances the mocked wall clock, the way real time passes for a timer. */
function advance(ms: number) {
  vi.setSystemTime(Date.now() + ms);
}

/** Re-reads a timer from IndexedDB — what a page refresh effectively does. */
function reload(id: string) {
  return db.timers.get(id);
}

beforeEach(async () => {
  await clearAllData();
  // Fake *only* Date. Faking setTimeout as well would stall fake-indexeddb,
  // which schedules its own work on real timers.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(START);
});

afterEach(() => {
  vi.useRealTimers();
});

async function startStudyTimer(label = 'Training') {
  const timer = await timersRepo.ensure({ kind: 'study', label });
  await timersRepo.start(timer.id);
  return timer.id;
}

/* ------------------------------------------------------------------ */
/* 1 — the reported bug, end to end                                    */
/* ------------------------------------------------------------------ */

describe('the 105-minute session that vanished', () => {
  it('reaches Daily after start → pause → stop', async () => {
    const id = await startStudyTimer();

    advance(105 * MINUTE);
    await timersRepo.pause(id);

    // The regression: at this point the old UI hid the timer entirely, because
    // it keyed off `running`. The row must still advertise unbanked time.
    const paused = await reload(id);
    expect(paused!.running).toBe(false);
    expect(isUnbankedTimer(paused!)).toBe(true);
    expect(elapsedSeconds(paused!)).toBe(105 * 60);

    const banked = await timersRepo.stop(id);
    expect(banked).toBe(105 * 60);

    // And Daily — which reads sessions, never timers — must now see it.
    const sessions = await sessionsRepo.byDate('2026-08-24');
    expect(sessions).toHaveLength(1);
    expect(sessions[0].seconds).toBe(105 * 60);

    const progress = computeDayProgress(
      '2026-08-24',
      makeDailyGoal('2026-08-24', { targetStudyMinutes: 240 }),
      sessions,
      [],
    );
    expect(progress.focusedSeconds).toBe(105 * 60);
    expect(progress.targetSeconds).toBe(4 * 60 * 60);
    expect(progress.studyPercent).toBeCloseTo(43.75, 2);
  });
});

/* ------------------------------------------------------------------ */
/* 2 — the required edge cases                                         */
/* ------------------------------------------------------------------ */

describe('edge case 1 — start, wait, stop', () => {
  it('banks the whole elapsed span', async () => {
    const id = await startStudyTimer();
    advance(30 * MINUTE);

    expect(await timersRepo.stop(id)).toBe(30 * 60);
    expect(await db.timers.get(id)).toBeUndefined();
  });
});

describe('edge case 2 — start, pause, resume, stop', () => {
  it('excludes the paused span and keeps the rest', async () => {
    const id = await startStudyTimer();

    advance(20 * MINUTE);
    await timersRepo.pause(id);

    advance(45 * MINUTE); // away from the desk — must not count
    await timersRepo.start(id);

    advance(10 * MINUTE);

    expect(await timersRepo.stop(id)).toBe(30 * 60);
  });
});

describe('edge case 3 — refresh while running', () => {
  it('restores elapsed time from the stored timestamp, not from zero', async () => {
    const id = await startStudyTimer();

    // 14:20 start, refreshed at 14:50 — the reload only re-reads the row.
    advance(30 * MINUTE);
    const afterRefresh = await reload(id);

    expect(afterRefresh!.running).toBe(true);
    expect(elapsedSeconds(afterRefresh!)).toBe(30 * 60);
  });

  it('does not double-count when a checkpoint landed before the refresh', async () => {
    const id = await startStudyTimer();

    advance(10 * MINUTE);
    await timersRepo.checkpoint(id);
    advance(20 * MINUTE);

    const afterRefresh = await reload(id);
    expect(elapsedSeconds(afterRefresh!)).toBe(30 * 60);
    expect(await timersRepo.stop(id)).toBe(30 * 60);
  });
});

describe('edge case 4 — navigating between routes', () => {
  it('is a no-op for the persisted timer', async () => {
    const id = await startStudyTimer();
    advance(12 * MINUTE);

    // An SPA route change never touches IndexedDB; the row is the state.
    const seen = await reload(id);
    expect(elapsedSeconds(seen!)).toBe(12 * 60);
    expect(await timersRepo.stop(id)).toBe(12 * 60);
  });
});

describe('edge case 5 — browser closed and reopened', () => {
  it('recovers the checkpointed time and refuses to invent the closed span', async () => {
    const id = await startStudyTimer();

    advance(40 * MINUTE);
    await timersRepo.checkpoint(id); // last checkpoint before the tab died

    // Browser shut for three hours. Wall-clock alone would claim 3h40m.
    advance(180 * MINUTE);

    const { interrupted } = await timersRepo.reconcileAll();
    expect(interrupted).toHaveLength(1);
    expect(interrupted[0].gapSeconds).toBe(180 * 60);

    const recovered = await reload(id);
    expect(recovered!.running).toBe(false);
    expect(elapsedSeconds(recovered!)).toBe(40 * 60);

    // Finishing from the recovery prompt banks only the witnessed time.
    expect(await timersRepo.stop(id)).toBe(40 * 60);
  });

  it('leaves a timer alone after an ordinary refresh', async () => {
    const id = await startStudyTimer();

    advance(5 * MINUTE);
    await timersRepo.checkpoint(id);
    advance(INTERRUPTED_STALE_MS - 1000); // still inside the grace window

    const { interrupted } = await timersRepo.reconcileAll();
    expect(interrupted).toHaveLength(0);
    expect((await reload(id))!.running).toBe(true);
  });

  it('can be resumed instead of finished, keeping the recovered total', async () => {
    const id = await startStudyTimer();
    advance(25 * MINUTE);
    await timersRepo.checkpoint(id);
    advance(120 * MINUTE);

    await timersRepo.reconcileAll();
    await timersRepo.start(id); // "Resume" in the recovery strip

    advance(5 * MINUTE);
    expect(await timersRepo.stop(id)).toBe(30 * 60);
  });
});

describe('edge case 6 — multiple pause/resume cycles', () => {
  it('accumulates every run and no pause', async () => {
    const id = await startStudyTimer();

    for (let i = 0; i < 4; i++) {
      advance(15 * MINUTE);
      await timersRepo.pause(id);
      advance(5 * MINUTE); // break
      await timersRepo.start(id);
    }
    advance(15 * MINUTE);

    expect(await timersRepo.stop(id)).toBe(75 * 60);
  });
});

describe('edge case 7 — background throttling', () => {
  it('does not drift, because elapsed comes from timestamps not from ticks', async () => {
    const id = await startStudyTimer();

    // A throttled tab may fire its interval once a minute instead of once a
    // second. No tick happens here at all, and the reading is still exact.
    advance(90 * MINUTE);

    expect(elapsedSeconds((await reload(id))!)).toBe(90 * 60);
  });
});

describe('edge case 8 — reloading never double-counts', () => {
  it('keeps the same total across repeated checkpoints', async () => {
    const id = await startStudyTimer();

    for (let i = 0; i < 10; i++) {
      advance(60_000);
      await timersRepo.checkpoint(id);
    }

    const timer = await reload(id);
    expect(timer!.accumulatedSeconds).toBe(600);
    expect(elapsedSeconds(timer!)).toBe(600);
    expect(await timersRepo.stop(id)).toBe(600);
  });
});

describe('edge case 9 — stopping twice', () => {
  it('banks the duration exactly once', async () => {
    const id = await startStudyTimer();
    advance(20 * MINUTE);

    const first = await timersRepo.stop(id);
    const second = await timersRepo.stop(id);

    expect(first).toBe(20 * 60);
    expect(second).toBe(0);
    expect(await db.sessions.count()).toBe(1);
  });

  it('banks once when two callers race the same timer', async () => {
    const id = await startStudyTimer();
    advance(20 * MINUTE);

    const [a, b] = await Promise.all([timersRepo.stop(id), timersRepo.stop(id)]);

    expect(await db.sessions.count()).toBe(1);
    expect(a + b).toBe(20 * 60);
  });

  it('adds problem time exactly once', async () => {
    const problem = makeProblem({ title: 'Two Sets', timeSpentSeconds: 0 });
    await db.problems.put(problem);

    const timer = await timersRepo.ensure({
      kind: 'problem',
      label: problem.title,
      problemId: problem.id,
    });
    await timersRepo.start(timer.id);
    advance(15 * MINUTE);

    await timersRepo.stop(timer.id);
    await timersRepo.stop(timer.id);

    expect((await db.problems.get(problem.id))!.timeSpentSeconds).toBe(15 * 60);
  });
});

describe('edge case 10 — existing history', () => {
  it('leaves earlier sessions untouched', async () => {
    const older = makeSession({ date: '2026-08-20', seconds: 3600, label: 'Old session' });
    await db.sessions.put(older);

    const id = await startStudyTimer();
    advance(10 * MINUTE);
    await timersRepo.stop(id);

    const kept = await db.sessions.get(older.id);
    expect(kept).toEqual(older);
    expect(await db.sessions.count()).toBe(2);
  });

  it('reconciles a legacy row that predates firstStartedAt', async () => {
    // Rows written by an earlier release simply lack the field.
    const legacy = {
      id: 'tmr_legacy',
      createdAt: START,
      updatedAt: START,
      kind: 'study' as const,
      label: 'Legacy',
      running: false,
      lastStartedAt: null,
      accumulatedSeconds: 1800,
      topicId: null,
      problemId: null,
      contestId: null,
      startedDate: '2026-08-24',
    };
    await db.timers.put(legacy);

    expect(await timersRepo.stop('tmr_legacy')).toBe(1800);
    const [session] = await sessionsRepo.byDate('2026-08-24');
    expect(session.seconds).toBe(1800);
    expect(session.startedAt).toBe(START);
  });
});

describe('edge case 11 — the session lands on the right day', () => {
  it('files the session under the day the run began', async () => {
    const id = await startStudyTimer();
    advance(45 * MINUTE);
    await timersRepo.stop(id);

    expect(await sessionsRepo.byDate('2026-08-24')).toHaveLength(1);
    expect(await sessionsRepo.byDate('2026-08-25')).toHaveLength(0);
  });

  it('re-stamps the day when an idle row is reused on a later date', async () => {
    // `ensure` matches by target, so yesterday's row is handed back today.
    const first = await timersRepo.ensure({ kind: 'study', label: 'Training' });
    expect(first.startedDate).toBe('2026-08-24');

    vi.setSystemTime(new Date('2026-08-26T09:00:00').getTime());

    const reused = await timersRepo.ensure({ kind: 'study', label: 'Training' });
    expect(reused.id).toBe(first.id);

    await timersRepo.start(reused.id);
    advance(20 * MINUTE);
    await timersRepo.stop(reused.id);

    expect(await sessionsRepo.byDate('2026-08-24')).toHaveLength(0);
    expect(await sessionsRepo.byDate('2026-08-26')).toHaveLength(1);
  });
});

describe('edge case 12 — crossing midnight', () => {
  /**
   * Documented decision: the whole session is filed under the day it *started*.
   *
   * `DailyGoal` is one plan per calendar day with a study target attached, so a
   * session begun at 23:40 belongs to the day the user sat down to work. The
   * alternatives are worse: moving it to the next day silently empties the day
   * being worked on, and splitting it across two days invents two sessions the
   * user never ran and makes "stop banks exactly once" untestable.
   */
  it('files a session begun at 23:40 under that day, not the next', async () => {
    vi.setSystemTime(new Date('2026-08-24T23:40:00').getTime());

    const id = await startStudyTimer('Late night');
    advance(50 * MINUTE); // finishes at 00:30 the next day

    const banked = await timersRepo.stop(id);
    expect(banked).toBe(50 * 60);

    const started = await sessionsRepo.byDate('2026-08-24');
    const ended = await sessionsRepo.byDate('2026-08-25');
    expect(started).toHaveLength(1);
    expect(started[0].seconds).toBe(50 * 60);
    expect(ended).toHaveLength(0);
  });

  it('records the true wall-clock start and end across the boundary', async () => {
    const startedAt = new Date('2026-08-24T23:40:00').getTime();
    vi.setSystemTime(startedAt);

    const id = await startStudyTimer('Late night');
    advance(50 * MINUTE);
    await timersRepo.stop(id);

    const [session] = await sessionsRepo.byDate('2026-08-24');
    expect(session.startedAt).toBe(startedAt);
    expect(session.endedAt).toBe(startedAt + 50 * MINUTE);
  });
});

/* ------------------------------------------------------------------ */
/* 3 — start/pause bookkeeping                                         */
/* ------------------------------------------------------------------ */

describe('start and pause bookkeeping', () => {
  it('persists the row immediately on start, before any stop', async () => {
    const id = await startStudyTimer();

    const stored = await reload(id);
    expect(stored).toBeDefined();
    expect(stored!.running).toBe(true);
    expect(stored!.lastStartedAt).toBe(START);
    expect(stored!.firstStartedAt).toBe(START);
    expect(stored!.startedDate).toBe('2026-08-24');
  });

  it('keeps the original start instant across a resume', async () => {
    const id = await startStudyTimer();
    advance(10 * MINUTE);
    await timersRepo.pause(id);
    advance(10 * MINUTE);
    await timersRepo.start(id);

    expect((await reload(id))!.firstStartedAt).toBe(START);
  });

  it('pauses any other running timer when a second one starts', async () => {
    const study = await startStudyTimer();
    advance(10 * MINUTE);

    const problemTimer = await timersRepo.ensure({
      kind: 'problem',
      label: 'Problem',
      problemId: 'prb_1',
    });
    await timersRepo.start(problemTimer.id);

    const study2 = await reload(study);
    expect(study2!.running).toBe(false);
    // Its ten minutes are preserved, not discarded.
    expect(elapsedSeconds(study2!)).toBe(10 * 60);
  });

  it('reports both unbanked timers so neither can be stranded', async () => {
    const study = await startStudyTimer();
    advance(10 * MINUTE);
    const problemTimer = await timersRepo.ensure({
      kind: 'problem',
      label: 'Problem',
      problemId: 'prb_1',
    });
    await timersRepo.start(problemTimer.id);
    advance(5 * MINUTE);

    const unbanked = await timersRepo.unbanked();
    expect(unbanked.map((t) => t.id).sort()).toEqual([problemTimer.id, study].sort());
  });

  it('discards deliberately without writing a session', async () => {
    const id = await startStudyTimer();
    advance(30 * MINUTE);

    expect(await timersRepo.stop(id, { discard: true })).toBe(0);
    expect(await db.sessions.count()).toBe(0);
    expect(await db.timers.get(id)).toBeUndefined();
  });
});
