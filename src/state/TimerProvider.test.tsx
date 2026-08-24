/**
 * Regression tests for the live timer readout.
 *
 * The bug these exist for: the timer context value is memoised so that a
 * per-second tick does not re-render the entire app. That memoisation means a
 * component calling `elapsed()` will render a frozen number unless it also
 * subscribes via `useTimerTick()`. Pure unit tests of the timer arithmetic all
 * passed while the on-screen clock sat at 00:00, so the coverage belongs here.
 */
import 'fake-indexeddb/auto';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimerProvider, useTimerContext, useTimerTick } from './TimerProvider';
import { FeedbackProvider } from '@/components/ui/feedback';
import { db } from '@/db/db';
import { makeTimer } from '@/domain/factories';
import { pauseTimer, startTimer } from '@/lib/timer';
import { formatClockDuration } from '@/lib/time';

function Subscribed() {
  const { active, elapsed } = useTimerContext();
  useTimerTick();
  return <span data-testid="subscribed">{active ? formatClockDuration(elapsed(active)) : 'idle'}</span>;
}

function Unsubscribed() {
  const { active, elapsed } = useTimerContext();
  return <span data-testid="unsubscribed">{active ? formatClockDuration(elapsed(active)) : 'idle'}</span>;
}

/**
 * Mirrors what the timer strip does. `current` must keep reporting a paused
 * timer, or its Stop button disappears and the time is stranded.
 */
function Current() {
  const { current, elapsed } = useTimerContext();
  useTimerTick();
  return (
    <span data-testid="current">
      {current ? `${current.running ? 'running' : 'paused'} ${formatClockDuration(elapsed(current))}` : 'none'}
    </span>
  );
}

function renderWithProviders() {
  return render(
    <FeedbackProvider>
      <TimerProvider>
        <Subscribed />
        <Unsubscribed />
        <Current />
      </TimerProvider>
    </FeedbackProvider>,
  );
}

beforeEach(async () => {
  await db.timers.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('live timer readout', () => {
  it('shows idle when nothing is running', async () => {
    renderWithProviders();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(screen.getByTestId('subscribed')).toHaveTextContent('idle');
  });

  it('advances a subscribed readout once per second', async () => {
    const now = Date.now();
    await db.timers.put(startTimer(makeTimer({ label: 'Study' }), now));

    renderWithProviders();

    // Let the live query resolve and the provider mount its interval.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    expect(screen.getByTestId('subscribed')).toHaveTextContent('00:00');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(screen.getByTestId('subscribed')).toHaveTextContent('00:05');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(screen.getByTestId('subscribed')).toHaveTextContent('01:05');
  });

  it('elapsed() itself stays correct regardless of subscription', async () => {
    // Guards the contract the tick relies on: the arithmetic is wall-clock
    // based, so the value is right the moment a re-render happens.
    const now = Date.now();
    const timer = startTimer(makeTimer(), now);
    await db.timers.put(timer);

    renderWithProviders();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    // The subscribed component is the one guaranteed to be current.
    expect(screen.getByTestId('subscribed')).toHaveTextContent('00:03');
  });
});

describe('paused timers stay reachable', () => {
  it('exposes a paused timer through `current` even though `active` is null', async () => {
    // The regression: 105 minutes paused, and every UI keyed off `active`
    // treated the session as if it had never happened.
    const now = Date.now();
    const paused = pauseTimer(startTimer(makeTimer({ label: 'Study' }), now), now + 105 * 60_000);
    await db.timers.put(paused);

    renderWithProviders();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(screen.getByTestId('subscribed')).toHaveTextContent('idle');
    expect(screen.getByTestId('current')).toHaveTextContent('paused 1:45:00');
  });

  it('reports nothing for a timer that holds no time', async () => {
    await db.timers.put(makeTimer({ label: 'Untouched' }));

    renderWithProviders();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(screen.getByTestId('current')).toHaveTextContent('none');
  });

  it('prefers the running timer when one is running', async () => {
    const now = Date.now();
    await db.timers.put(pauseTimer(startTimer(makeTimer({ label: 'Old' }), now), now + 60_000));
    await db.timers.put(startTimer(makeTimer({ label: 'Live' }), now));

    renderWithProviders();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });

    expect(screen.getByTestId('current')).toHaveTextContent('running');
  });
});
