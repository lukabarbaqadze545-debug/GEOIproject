/**
 * Interrupted-session recovery.
 *
 * Shown when the app loads and finds a timer that was still running the last
 * time any tab was open — a closed browser, a killed tab, a reboot. The time up
 * to the last checkpoint is already safe on disk; what this strip does is make
 * the user decide what happens to it, because both silent alternatives are bad:
 * silently resuming would count the hours the browser was shut as study time,
 * and silently discarding would throw away real work.
 *
 * `gapSeconds` is the span nobody was watching. It is reported, never banked.
 */
import { useTimerContext } from '@/state/TimerProvider';
import { formatDuration } from '@/lib/time';
import { formatClock } from '@/lib/date';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/feedback';
import { timerStartedAt } from '@/lib/timer';
import { SESSION_KIND_LABELS } from '@/domain/types';

export function TimerRecoveryBar() {
  const { recovery, elapsed, start, stop, dismissRecovery } = useTimerContext();
  const toast = useToast();

  if (!recovery) return null;

  const { timer, gapSeconds } = recovery;
  const seconds = elapsed(timer);

  const onResume = async () => {
    await start(timer.id);
    toast('სესია გაგრძელდა', {
      detail: `გრძელდება ${formatDuration(seconds)}-იდან.`,
    });
  };

  const onFinish = async () => {
    const banked = await stop(timer.id);
    toast(banked > 0 ? 'სესია შენახულია' : 'შესანახი არაფერია', {
      tone: banked > 0 ? 'success' : 'info',
      detail:
        banked > 0
          ? `${formatDuration(banked)} დაემატა შენს ფოკუსირებულ სასწავლო დროს.`
          : 'აღდგენილი ტაიმერი ჩასაწერად ძალიან მოკლე იყო.',
    });
  };

  return (
    <div className="shrink-0 border-b border-warning/30 bg-warning-soft/40 px-3 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-warning-soft text-warning">
          <Icon name="refresh" size={14} />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-text">
            სასწავლო სესია აღდგენილია
            <span className="ml-1.5 font-normal text-muted">
              {timer.label || SESSION_KIND_LABELS[timer.kind]}
            </span>
          </p>
          <p className="nums mt-0.5 text-xs text-muted">
            დაიწყო {formatClock(timerStartedAt(timer))} · დაფიქსირებული დრო{' '}
            <span className="font-medium text-text">{formatDuration(seconds)}</span>
            {gapSeconds > 60 && (
              <span className="text-dim">
                {' '}
                · {formatDuration(gapSeconds)}, სანამ აპლიკაცია დახურული იყო, არ ჩაითვალა
              </span>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void onResume()}
            className="rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-text transition-colors hover:border-border-strong"
          >
            გაგრძელება
          </button>
          <button
            type="button"
            onClick={() => void onFinish()}
            className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-accent-contrast transition-opacity hover:opacity-90"
          >
            სესიის დასრულება
          </button>
          <button
            type="button"
            onClick={dismissRecovery}
            aria-label="მოგვიანებით გადავწყვეტ"
            title="მოგვიანებით გადავწყვეტ — ტაიმერი დაპაუზებული რჩება"
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-text"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
