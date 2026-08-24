/**
 * Start / pause / resume / stop control for a timer attached to a target.
 *
 * The timer row is created lazily on first Start, so browsing a list of
 * problems does not litter the database with unused timers.
 */
import { useState } from 'react';
import { useTimerContext, useTimerTick } from '@/state/TimerProvider';
import type { TimerTarget } from '@/db/repositories/timers';
import { Button, Input } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/feedback';
import { formatClockDuration, formatDuration, parseDuration } from '@/lib/time';
import { Icon } from '@/components/ui/Icon';
import clsx from 'clsx';

export interface TimerControlProps {
  target: TimerTarget;
  size?: 'sm' | 'md';
  /** Called with the banked seconds after Stop. */
  onStopped?: (seconds: number) => void;
  className?: string;
  /** Shows the elapsed readout even when no timer exists yet. */
  showZero?: boolean;
}

export function TimerControl({ target, size = 'sm', onStopped, className, showZero }: TimerControlProps) {
  const { timers, elapsed, start, pause, stop, setSeconds, ensure } = useTimerContext();
  // Subscribing to the tick is what keeps the readout live.
  useTimerTick();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const timer = timers.find((t) =>
    target.problemId
      ? t.problemId === target.problemId
      : target.contestId
        ? t.contestId === target.contestId
        : t.problemId === null && t.contestId === null && t.kind === target.kind,
  );

  const seconds = timer ? elapsed(timer) : 0;

  const onStart = async () => {
    const record = timer ?? (await ensure(target));
    await start(record.id);
  };

  const onStop = async () => {
    if (!timer) return;
    const banked = await stop(timer.id);
    if (banked > 0) {
      toast('დრო ჩაიწერა', {
        tone: 'success',
        detail: `${formatDuration(banked)} დაემატა შენს ფოკუსირებულ სასწავლო დროს.`,
      });
    }
    onStopped?.(banked);
  };

  const applyCorrection = async () => {
    const parsed = parseDuration(draft);
    if (parsed === null) {
      toast('ხანგრძლივობა ვერ ამოვიცანი', {
        tone: 'error',
        detail: 'სცადე 45, 45m, 1h30 ან 1:30.',
      });
      return;
    }
    const record = timer ?? (await ensure(target));
    await setSeconds(record.id, parsed);
    setEditing(false);
    toast('ტაიმერი შესწორდა', { detail: `დაყენდა ${formatDuration(parsed)}.` });
  };

  const running = timer?.running ?? false;
  const hasTime = seconds > 0;

  return (
    <div className={clsx('flex items-center gap-1.5', className)}>
      {(hasTime || showZero) && (
        <button
          type="button"
          onClick={() => {
            setDraft(String(Math.round(seconds / 60)));
            setEditing(true);
          }}
          title="ჩაწერილი დროის შესწორება"
          className={clsx(
            'nums rounded px-1.5 py-0.5 font-mono tabular-nums transition-colors hover:bg-surface-2',
            size === 'sm' ? 'text-[13px]' : 'text-sm',
            running ? 'text-accent' : 'text-muted',
          )}
        >
          {formatClockDuration(seconds)}
        </button>
      )}

      <Button
        size={size}
        variant={running ? 'secondary' : hasTime ? 'secondary' : 'primary'}
        icon={running ? 'pause' : 'play'}
        iconOnly
        aria-label={running ? 'ტაიმერის დაპაუზება' : hasTime ? 'ტაიმერის გაგრძელება' : 'ტაიმერის დაწყება'}
        onClick={() => (running && timer ? pause(timer.id) : onStart())}
      />

      {timer && hasTime && (
        <Button
          size={size}
          variant="ghost"
          icon="stop"
          iconOnly
          aria-label="დასრულება და დროის ჩაწერა"
          onClick={() => void onStop()}
        />
      )}

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="ჩაწერილი დროის შესწორება"
        description="გამოიყენე, როცა ტაიმერის ჩართვა დაგავიწყდა ან ჩართული დაგრჩა."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              გაუქმება
            </Button>
            <Button variant="primary" onClick={() => void applyCorrection()}>
              შენახვა
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="45"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') void applyCorrection();
            }}
          />
          <p className="flex items-start gap-1.5 text-xs text-dim">
            <Icon name="info" size={13} className="mt-0.5 shrink-0" />
            <span>
              უბრალო რიცხვი წუთებია. <span className="font-mono text-muted">45</span>,{' '}
              <span className="font-mono text-muted">1h30</span> და{' '}
              <span className="font-mono text-muted">1:30</span> — ყველა მუშაობს.
            </span>
          </p>
        </div>
      </Modal>
    </div>
  );
}
