/**
 * Timer context.
 *
 * Exactly one interval runs for the whole app; every timer readout subscribes
 * to the same tick. The tick only advances a counter — elapsed time is always
 * recomputed from the persisted start instant, so nothing drifts when the tab
 * is throttled in the background or the phone sleeps.
 *
 * Three separate mechanisms keep a session from being lost, and they are worth
 * keeping distinct:
 *
 *  1. **Timestamps** are authoritative. `elapsed()` is always
 *     `accumulatedSeconds + (now - lastStartedAt)`, never an interval counter.
 *  2. **Checkpoints** persist that number every 30s (and whenever the page is
 *     hidden), so a browser that is killed loses seconds, not hours.
 *  3. **Recovery** catches the case the first two cannot: the app was gone
 *     entirely. See `reconcileInterrupted`.
 *
 * `current` — not `active` — is what the UI must render. A *paused* timer still
 * holds the user's minutes, and the original bug here was that pausing made the
 * only Stop button in the app disappear, stranding them.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { timersRepo, type TimerTarget } from '@/db/repositories/timers';
import { CHECKPOINT_INTERVAL_MS, elapsedSeconds, isUnbankedTimer, timerStartedAt } from '@/lib/timer';
import { formatDuration } from '@/lib/time';
import { useTimers } from './queries';
import { useToast } from '@/components/ui/feedback';
import type { ID, TimerRecord } from '@/domain/types';

/** A session the app found already in progress when it loaded. */
export interface TimerRecovery {
  timer: TimerRecord;
  /** Wall-clock time that passed while the app was not running to witness it. */
  gapSeconds: number;
}

interface TimerContextValue {
  timers: TimerRecord[];
  /** The single *running* timer, if any. */
  active: TimerRecord | null;
  /**
   * The timer the UI should show: the running one, or else the most recent
   * paused timer that still holds unbanked time. Never hides the user's time.
   */
  current: TimerRecord | null;
  /** Seconds elapsed on `timer`, recomputed every tick. */
  elapsed: (timer: TimerRecord) => number;
  /** An interrupted session awaiting a Resume / Finish decision. */
  recovery: TimerRecovery | null;
  /** Leaves the timer paused and untouched; only clears the prompt. */
  dismissRecovery: () => void;
  ensure: (target: TimerTarget) => Promise<TimerRecord>;
  start: (id: ID) => Promise<void>;
  pause: (id: ID) => Promise<void>;
  toggle: (id: ID) => Promise<void>;
  stop: (id: ID, opts?: { discard?: boolean; note?: string }) => Promise<number>;
  setSeconds: (id: ID, seconds: number) => Promise<void>;
  /** Starts a timer for a target in one call, creating it if needed. */
  startFor: (target: TimerTarget) => Promise<TimerRecord>;
}

const TimerContext = createContext<TimerContextValue | null>(null);

/**
 * Separate context carrying only the per-second tick.
 *
 * The main timer context value must stay referentially stable between ticks,
 * or every screen in the app would re-render once a second. Components that
 * actually display a live readout subscribe to this instead — and because a
 * context value change re-renders subscribers, that subscription is what makes
 * `elapsed()` recompute. A component that calls `elapsed()` without calling
 * `useTimerTick()` will show a frozen number.
 */
const TimerTickContext = createContext(0);

export function TimerProvider({ children }: { children: ReactNode }) {
  const timers = useTimers();
  const toast = useToast();
  const [tick, setTick] = useState(0);
  const [recovery, setRecovery] = useState<TimerRecovery | null>(null);
  const reconciled = useRef(false);

  const active = useMemo(() => timers.find((t) => t.running) ?? null, [timers]);

  // Paused-but-unbanked timers stay visible; the newest run wins when several
  // exist (a problem timer and a study timer can both be part-way through).
  const current = useMemo(() => {
    if (active) return active;
    const unbanked = timers.filter(isUnbankedTimer);
    if (!unbanked.length) return null;
    return unbanked.reduce((newest, t) => (timerStartedAt(t) > timerStartedAt(newest) ? t : newest));
  }, [active, timers]);

  // Tick only while something is running: no wasted renders on idle screens.
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  // Recompute immediately when the tab becomes visible again, so a phone
  // returning from sleep shows the correct time without waiting for a tick.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setTick((n) => n + 1);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  /**
   * Periodic checkpoint. Timestamps remain the authoritative calculation — this
   * only writes the already-derived total to disk so an unclean exit has
   * something to recover from. Deliberately slow: once every 30 seconds, not
   * once a second.
   */
  useEffect(() => {
    if (!active) return;
    const id = active.id;
    const handle = window.setInterval(() => {
      void timersRepo.checkpoint(id);
    }, CHECKPOINT_INTERVAL_MS);
    return () => window.clearInterval(handle);
  }, [active]);

  /**
   * Checkpoint on the way out. `pagehide` is the one event that reliably fires
   * when a tab is closed or the phone swaps the app out; the write is
   * best-effort and may not land, which is exactly why the interval above
   * exists as well.
   */
  useEffect(() => {
    if (!active) return;
    const id = active.id;
    const flush = () => {
      void timersRepo.checkpoint(id);
    };
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [active]);

  // Reconcile timers left over from a previous app load, once per load.
  useEffect(() => {
    if (reconciled.current) return;
    reconciled.current = true;
    void timersRepo.reconcileAll().then(({ capped, interrupted }) => {
      for (const item of capped) {
        toast('A timer was left running and has been capped', {
          tone: 'warning',
          detail: `"${item.timer.label || 'Study'}" was paused at 6h; ${formatDuration(
            item.discardedSeconds,
          )} was not counted. Correct it manually if needed.`,
          durationMs: 12_000,
        });
      }
      // Surface the most recent interrupted session for an explicit decision
      // rather than silently resuming or silently discarding it.
      const [first] = interrupted;
      if (first) setRecovery({ timer: first.timer, gapSeconds: first.gapSeconds });
    });
  }, [toast]);

  const elapsed = useCallback((timer: TimerRecord) => elapsedSeconds(timer), []);

  const ensure = useCallback((target: TimerTarget) => timersRepo.ensure(target), []);

  const dismissRecovery = useCallback(() => setRecovery(null), []);

  const start = useCallback(async (id: ID) => {
    setRecovery((r) => (r?.timer.id === id ? null : r));
    await timersRepo.start(id);
  }, []);

  const pause = useCallback(async (id: ID) => {
    await timersRepo.pause(id);
  }, []);

  const toggle = useCallback(
    async (id: ID) => {
      const timer = timers.find((t) => t.id === id);
      if (timer?.running) await timersRepo.pause(id);
      else await timersRepo.start(id);
    },
    [timers],
  );

  const stop = useCallback((id: ID, opts: { discard?: boolean; note?: string } = {}) => {
    setRecovery((r) => (r?.timer.id === id ? null : r));
    return timersRepo.stop(id, opts);
  }, []);

  const setSeconds = useCallback(async (id: ID, seconds: number) => {
    await timersRepo.setSeconds(id, seconds);
  }, []);

  const startFor = useCallback(async (target: TimerTarget) => {
    const timer = await timersRepo.ensure(target);
    await timersRepo.start(timer.id);
    return timer;
  }, []);

  const value = useMemo<TimerContextValue>(
    () => ({
      timers,
      active,
      current,
      elapsed,
      recovery,
      dismissRecovery,
      ensure,
      start,
      pause,
      toggle,
      stop,
      setSeconds,
      startFor,
    }),
    [
      timers,
      active,
      current,
      elapsed,
      recovery,
      dismissRecovery,
      ensure,
      start,
      pause,
      toggle,
      stop,
      setSeconds,
      startFor,
    ],
  );

  return (
    <TimerContext.Provider value={value}>
      <TimerTickContext.Provider value={tick}>{children}</TimerTickContext.Provider>
    </TimerContext.Provider>
  );
}

/**
 * Subscribes to the one-second tick. Call this in any component that renders a
 * running timer's elapsed time; the returned number is not meant to be used
 * directly, only to trigger the re-render.
 */
export function useTimerTick(): number {
  return useContext(TimerTickContext);
}

export function useTimerContext(): TimerContextValue {
  const context = useContext(TimerContext);
  if (!context) throw new Error('useTimerContext must be used inside <TimerProvider>');
  return context;
}
