/**
 * Timer context.
 *
 * Exactly one interval runs for the whole app; every timer readout subscribes
 * to the same tick. The tick only advances a counter — elapsed time is always
 * recomputed from the persisted start instant, so nothing drifts when the tab
 * is throttled in the background or the phone sleeps.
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
import { elapsedSeconds } from '@/lib/timer';
import { formatDuration } from '@/lib/time';
import { useTimers } from './queries';
import { useToast } from '@/components/ui/feedback';
import type { ID, TimerRecord } from '@/domain/types';

interface TimerContextValue {
  timers: TimerRecord[];
  /** The single running timer, if any. */
  active: TimerRecord | null;
  /** Seconds elapsed on `timer`, recomputed every tick. */
  elapsed: (timer: TimerRecord) => number;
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
  const reconciled = useRef(false);

  const active = useMemo(() => timers.find((t) => t.running) ?? null, [timers]);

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

  // Cap timers left running across a long absence, once per app load.
  useEffect(() => {
    if (reconciled.current) return;
    reconciled.current = true;
    void timersRepo.reconcileAll().then((capped) => {
      for (const item of capped) {
        toast('A timer was left running and has been capped', {
          tone: 'warning',
          detail: `"${item.timer.label || 'Study'}" was paused at 6h; ${formatDuration(
            item.discardedSeconds,
          )} was not counted. Correct it manually if needed.`,
          durationMs: 12_000,
        });
      }
    });
  }, [toast]);

  const elapsed = useCallback((timer: TimerRecord) => elapsedSeconds(timer), []);

  const ensure = useCallback((target: TimerTarget) => timersRepo.ensure(target), []);

  const start = useCallback(async (id: ID) => {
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

  const stop = useCallback(
    (id: ID, opts: { discard?: boolean; note?: string } = {}) => timersRepo.stop(id, opts),
    [],
  );

  const setSeconds = useCallback(async (id: ID, seconds: number) => {
    await timersRepo.setSeconds(id, seconds);
  }, []);

  const startFor = useCallback(async (target: TimerTarget) => {
    const timer = await timersRepo.ensure(target);
    await timersRepo.start(timer.id);
    return timer;
  }, []);

  const value = useMemo<TimerContextValue>(
    () => ({ timers, active, elapsed, ensure, start, pause, toggle, stop, setSeconds, startFor }),
    [timers, active, elapsed, ensure, start, pause, toggle, stop, setSeconds, startFor],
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
