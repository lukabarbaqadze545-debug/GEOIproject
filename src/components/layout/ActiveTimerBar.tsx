/**
 * Persistent running-timer strip.
 *
 * Visible on every screen while a timer runs, so it is impossible to leave one
 * going by accident — the single most common way self-tracked study hours end
 * up wrong.
 */
import { useNavigate } from 'react-router-dom';
import { useTimerContext, useTimerTick } from '@/state/TimerProvider';
import { formatClockDuration, formatDuration } from '@/lib/time';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/feedback';
import { SESSION_KIND_LABELS } from '@/domain/types';

export function ActiveTimerBar() {
  const { active, elapsed, pause, start, stop } = useTimerContext();
  useTimerTick();
  const toast = useToast();
  const navigate = useNavigate();

  if (!active) return null;

  const seconds = elapsed(active);

  const goToTarget = () => {
    if (active.contestId) navigate(`/contest/${active.contestId}/run`);
    else if (active.problemId) navigate(`/problems?focus=${active.problemId}`);
  };

  const onStop = async () => {
    const banked = await stop(active.id);
    toast(banked > 0 ? 'Session saved' : 'Timer discarded', {
      tone: banked > 0 ? 'success' : 'info',
      detail:
        banked > 0
          ? `${formatDuration(banked)} added to your focused study time${active.problemId ? ' and to the problem' : ''}.`
          : 'Too short to record.',
    });
  };

  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-accent/25 bg-accent-soft/50 px-3 py-2 sm:px-5">
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
      </span>

      <button
        type="button"
        onClick={goToTarget}
        className="min-w-0 flex-1 text-left"
        title="Go to what this timer is tracking"
      >
        <p className="truncate text-[13px] font-medium text-text">
          {active.label || SESSION_KIND_LABELS[active.kind]}
        </p>
      </button>

      <span className="nums shrink-0 font-mono text-sm font-semibold text-accent tabular-nums">
        {formatClockDuration(seconds)}
      </span>

      <button
        type="button"
        onClick={() => (active.running ? pause(active.id) : start(active.id))}
        aria-label={active.running ? 'Pause timer' : 'Resume timer'}
        className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text"
      >
        <Icon name={active.running ? 'pause' : 'play'} size={16} />
      </button>
      <button
        type="button"
        onClick={onStop}
        aria-label="Stop timer and save the session"
        className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-negative"
      >
        <Icon name="stop" size={16} />
      </button>
    </div>
  );
}
