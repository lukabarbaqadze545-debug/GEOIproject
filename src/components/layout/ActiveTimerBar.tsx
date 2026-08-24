/**
 * Persistent timer strip.
 *
 * Visible on every screen while a timer holds unbanked time, so it is
 * impossible to leave one going by accident — the single most common way
 * self-tracked study hours end up wrong.
 *
 * It keys off `current`, not `active`. The bug this file is written against:
 * when it rendered only while `running` was true, pausing unmounted the strip,
 * and with it the only Stop button a study timer had anywhere in the app. The
 * accumulated minutes were then stuck in a row no screen could reach and never
 * became a `StudySession`, so Daily kept reporting `0 / 4h`.
 */
import { useNavigate } from 'react-router-dom';
import { useTimerContext, useTimerTick } from '@/state/TimerProvider';
import { formatClockDuration, formatDuration } from '@/lib/time';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/feedback';
import { SESSION_KIND_LABELS } from '@/domain/types';
import clsx from 'clsx';

export function ActiveTimerBar() {
  const { current, recovery, elapsed, pause, start, stop } = useTimerContext();
  useTimerTick();
  const toast = useToast();
  const navigate = useNavigate();

  if (!current) return null;
  // The recovery strip is already showing this timer with its own controls.
  if (recovery?.timer.id === current.id) return null;

  const seconds = elapsed(current);
  const running = current.running;

  const goToTarget = () => {
    if (current.contestId) navigate(`/contest/${current.contestId}/run`);
    else if (current.problemId) navigate(`/problems?focus=${current.problemId}`);
  };

  const onStop = async () => {
    const banked = await stop(current.id);
    toast(banked > 0 ? 'სესია შენახულია' : 'ტაიმერი გაუქმდა', {
      tone: banked > 0 ? 'success' : 'info',
      detail:
        banked > 0
          ? `${formatDuration(banked)} დაემატა შენს ფოკუსირებულ სასწავლო დროს${current.problemId ? ' და ამოცანასაც' : ''}.`
          : 'ჩასაწერად ძალიან მოკლეა.',
    });
  };

  return (
    <div
      className={clsx(
        'flex shrink-0 items-center gap-2 border-b px-3 py-2 sm:px-5',
        running ? 'border-accent/25 bg-accent-soft/50' : 'border-warning/25 bg-warning-soft/40',
      )}
    >
      {running ? (
        <span className="relative flex h-2 w-2 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
        </span>
      ) : (
        <span className="flex h-2 w-2 shrink-0 rounded-full bg-warning" />
      )}

      <button
        type="button"
        onClick={goToTarget}
        className="min-w-0 flex-1 text-left"
        title="გადადი იქ, რასაც ეს ტაიმერი ითვლის"
      >
        <p className="truncate text-[13px] font-medium text-text">
          {current.label || SESSION_KIND_LABELS[current.kind]}
        </p>
      </button>

      <span
        className={clsx(
          'shrink-0 text-[11px] font-semibold tracking-wider uppercase',
          running ? 'text-accent' : 'text-warning',
        )}
      >
        {running ? 'მიმდინარეობს' : 'დაპაუზებულია'}
      </span>

      <span
        className={clsx(
          'nums shrink-0 font-mono text-sm font-semibold tabular-nums',
          running ? 'text-accent' : 'text-warning',
        )}
      >
        {formatClockDuration(seconds)}
      </span>

      <button
        type="button"
        onClick={() => (running ? pause(current.id) : start(current.id))}
        aria-label={running ? 'ტაიმერის დაპაუზება' : 'ტაიმერის გაგრძელება'}
        className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text"
      >
        <Icon name={running ? 'pause' : 'play'} size={16} />
      </button>
      <button
        type="button"
        onClick={() => void onStop()}
        aria-label="ტაიმერის დასრულება და სესიის შენახვა"
        className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-negative"
      >
        <Icon name="stop" size={16} />
      </button>
    </div>
  );
}
