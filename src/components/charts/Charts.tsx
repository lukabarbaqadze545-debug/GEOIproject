/**
 * Chart components.
 *
 * Plain SVG, no charting library: the four forms this app needs are simple,
 * and hand-rolling them keeps the bundle small enough to install over a phone
 * connection. Every chart ships a hover/tap tooltip and, where more than one
 * series exists, a legend carrying the numbers — so identity is never conveyed
 * by colour alone.
 */
import { useId, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { useChartPalette } from './useChartTheme';
import { RESULT_ORDER } from './palette';
import { PROBLEM_RESULT_LABELS, type ProblemResult, type ResultBreakdown } from '@/domain/types';
import { formatDuration, formatPercent } from '@/lib/time';
import { formatDateShort, formatWeekday } from '@/lib/date';

/* -------------------------------- Tooltip -------------------------------- */

interface TooltipState {
  x: number;
  y: number;
  content: ReactNode;
}

function Tooltip({ state, width }: { state: TooltipState | null; width: number }) {
  if (!state) return null;
  // Keep the bubble inside the plot on the left and right edges.
  const clampedX = Math.min(Math.max(state.x, 60), Math.max(width - 60, 60));
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-lg border border-border-strong bg-bg-elevated px-2.5 py-1.5 text-xs whitespace-nowrap"
      style={{ left: clampedX, top: state.y - 8, boxShadow: '0 8px 24px -8px rgb(0 0 0 / 0.5)' }}
      role="tooltip"
    >
      {state.content}
    </div>
  );
}

/* ------------------------------ Daily bars ------------------------------- */

export interface DayDatum {
  date: string;
  seconds: number;
  problems: number;
  solvedIndependently: number;
}

export interface DailyBarsProps {
  days: DayDatum[];
  /** Daily study target in seconds; drawn as a reference line when set. */
  targetSeconds?: number | null;
  height?: number;
  /** `weekday` for a 7-day week, `date` for a month. */
  labelMode?: 'weekday' | 'date' | 'sparse';
  className?: string;
}

export function DailyBars({
  days,
  targetSeconds = null,
  height = 132,
  labelMode = 'weekday',
  className,
}: DailyBarsProps) {
  const palette = useChartPalette();
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const clipId = useId();

  if (!days.length) return null;

  const maxSeconds =
    Math.max(
      ...days.map((d) => d.seconds),
      targetSeconds ?? 0,
      1800, // Always show at least a 30-minute scale so one short day is not full height.
    ) * 1.08; // Headroom, so the target line never sits flush against the top edge.
  const plotHeight = height - 22;
  const slot = 100 / days.length;
  // 2px surface gap between adjacent bars, expressed in percent of the width.
  const gapPercent = Math.min(slot * 0.28, 2.2);
  const barWidth = slot - gapPercent;

  const targetY = targetSeconds ? plotHeight - (targetSeconds / maxSeconds) * plotHeight : null;

  return (
    <div className={clsx('relative', className)}>
      <Tooltip state={tooltip} width={1000} />
      <svg
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        role="img"
        aria-label="ფოკუსირებული სასწავლო დრო დღეების მიხედვით"
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width="100" height={plotHeight} />
          </clipPath>
        </defs>

        {/* Recessive gridlines at quarter steps. */}
        {[0.25, 0.5, 0.75, 1].map((fraction) => (
          <line
            key={fraction}
            x1="0"
            x2="100"
            y1={plotHeight - fraction * plotHeight}
            y2={plotHeight - fraction * plotHeight}
            stroke={palette.grid}
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {targetY !== null && (
          <line
            x1="0"
            x2="100"
            y1={targetY}
            y2={targetY}
            stroke={palette.target}
            strokeWidth="1.5"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        )}

        <g clipPath={`url(#${clipId})`}>
          {days.map((day, index) => {
            const barHeight = (day.seconds / maxSeconds) * plotHeight;
            const x = index * slot + gapPercent / 2;
            const hasData = day.seconds > 0;
            return (
              <g key={day.date}>
                {/* Full-height hit target: a 3-minute bar is impossible to hover. */}
                <rect
                  x={x}
                  y={0}
                  width={barWidth}
                  height={plotHeight}
                  fill="transparent"
                  onMouseEnter={(event) => {
                    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
                    if (!box) return;
                    setTooltip({
                      x: ((index + 0.5) / days.length) * box.width,
                      y: plotHeight - barHeight,
                      content: (
                        <span className="nums">
                          <span className="font-medium">{formatDateShort(day.date)}</span>
                          {' · '}
                          {formatDuration(day.seconds)}
                          {day.problems > 0 && ` · ${day.problems} problem${day.problems === 1 ? '' : 's'}`}
                        </span>
                      ),
                    });
                  }}
                  onMouseLeave={() => setTooltip(null)}
                />
                {hasData ? (
                  <rect
                    x={x}
                    y={plotHeight - barHeight}
                    width={barWidth}
                    height={Math.max(barHeight, 2)}
                    rx="1.6"
                    fill={palette.magnitude}
                    className="pointer-events-none"
                  />
                ) : (
                  <rect
                    x={x}
                    y={plotHeight - 2}
                    width={barWidth}
                    height="2"
                    rx="1"
                    fill={palette.grid}
                    className="pointer-events-none"
                  />
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <div className="mt-1 flex" aria-hidden="true">
        {days.map((day, index) => {
          const show =
            labelMode === 'weekday' ||
            (labelMode === 'date' && (index === 0 || index === days.length - 1 || (index + 1) % 7 === 0)) ||
            (labelMode === 'sparse' && index % Math.ceil(days.length / 6) === 0);
          return (
            <span
              key={day.date}
              className="min-w-0 flex-1 text-center text-[10px] text-dim"
              style={{ color: undefined }}
            >
              {show ? (labelMode === 'weekday' ? formatWeekday(day.date) : formatDateShort(day.date)) : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------- Result mix stack --------------------------- */

export interface ResultMixProps {
  results: ResultBreakdown;
  /** Renders the legend beneath; turn off inside dense tiles. */
  showLegend?: boolean;
  height?: number;
  className?: string;
}

export function ResultMix({ results, showLegend = true, height = 12, className }: ResultMixProps) {
  const palette = useChartPalette();
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const counts: Record<ProblemResult, number> = {
    solved_independently: results.solvedIndependently,
    solved_with_hint: results.solvedWithHint,
    solved_after_editorial: results.solvedAfterEditorial,
    unsolved: results.unsolved,
    retry_later: results.retryLater,
  };

  const total = results.attempted;
  if (!total) {
    return (
      <div className={className}>
        <div className="h-3 w-full rounded-full bg-surface-3" />
        <p className="mt-2 text-xs text-dim">ამ პერიოდში ამოცანები ჯერ არ დაფიქსირებულა.</p>
      </div>
    );
  }

  const visible = RESULT_ORDER.filter((key) => counts[key] > 0);

  return (
    <div className={clsx('@container/legend relative', className)}>
      <Tooltip state={tooltip} width={1000} />
      <div
        className="flex w-full gap-[2px] overflow-hidden rounded-full"
        style={{ height }}
        role="img"
        aria-label={visible
          .map((key) => `${PROBLEM_RESULT_LABELS[key]}: ${counts[key]}`)
          .join(', ')}
      >
        {visible.map((key) => (
          <div
            key={key}
            className="h-full first:rounded-l-full last:rounded-r-full"
            style={{ width: `${(counts[key] / total) * 100}%`, background: palette.result[key] }}
            onMouseEnter={(event) => {
              const box = event.currentTarget.parentElement?.getBoundingClientRect();
              const own = event.currentTarget.getBoundingClientRect();
              if (!box) return;
              setTooltip({
                x: own.left - box.left + own.width / 2,
                y: 0,
                content: (
                  <span className="nums">
                    {PROBLEM_RESULT_LABELS[key]} · {counts[key]} ({formatPercent(counts[key] / total)})
                  </span>
                ),
              });
            }}
            onMouseLeave={() => setTooltip(null)}
          />
        ))}
      </div>

      {showLegend && (
        // Container query, not a viewport breakpoint: this legend renders both
        // full-width and inside a narrow report sidebar.
        <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 @sm/legend:grid-cols-2">
          {RESULT_ORDER.map((key) => (
            <li key={key} className="flex items-center gap-2 text-[13px]">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                style={{ background: palette.result[key] }}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate text-muted">{PROBLEM_RESULT_LABELS[key]}</span>
              <span className="nums shrink-0 font-medium text-text">{counts[key]}</span>
              <span className="nums w-10 shrink-0 text-right text-dim">
                {formatPercent(counts[key] / total)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* --------------------------- Horizontal bar list ------------------------- */

export interface BarRow {
  id: string;
  label: string;
  value: number;
  /** Optional highlighted portion of `value`, e.g. solved independently. */
  highlight?: number;
  hint?: string;
}

export interface BarListProps {
  rows: BarRow[];
  /** Formats the trailing value label. */
  format?: (value: number) => string;
  highlightLabel?: string;
  valueLabel?: string;
  max?: number;
  className?: string;
  onRowClick?: (id: string) => void;
  emptyMessage?: string;
}

/**
 * Horizontal bars with the value printed on every row — the chart and its
 * table are the same object, which is what keeps the numbers honest.
 */
export function BarList({
  rows,
  format = (value) => String(value),
  highlightLabel,
  valueLabel,
  max,
  className,
  onRowClick,
  emptyMessage = 'ჯერ არაფერია დაფიქსირებული.',
}: BarListProps) {
  const palette = useChartPalette();

  if (!rows.length) return <p className="py-2 text-sm text-dim">{emptyMessage}</p>;

  const scale = max ?? Math.max(...rows.map((r) => r.value), 1);
  const hasHighlight = rows.some((r) => r.highlight !== undefined);

  return (
    <div className={clsx('space-y-2.5', className)}>
      {hasHighlight && highlightLabel && (
        <div className="flex items-center gap-4 pb-0.5 text-[11px] text-dim">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: palette.magnitude }} />
            {highlightLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: palette.magnitudeSoft }} />
            {valueLabel ?? 'სულ'}
          </span>
        </div>
      )}

      {rows.map((row) => {
        const width = (row.value / scale) * 100;
        const highlightWidth = row.highlight !== undefined ? (row.highlight / scale) * 100 : 0;
        const Row = onRowClick ? 'button' : 'div';
        return (
          <Row
            key={row.id}
            type={onRowClick ? 'button' : undefined}
            onClick={onRowClick ? () => onRowClick(row.id) : undefined}
            className={clsx(
              'block w-full text-left',
              onRowClick && 'rounded-md transition-colors hover:bg-surface-2',
            )}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[13px] text-text">{row.label}</span>
              <span className="nums shrink-0 text-[13px] font-medium text-muted">
                {format(row.value)}
                {row.hint && <span className="ml-1.5 text-dim">{row.hint}</span>}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
              <div className="relative h-full" style={{ width: `${Math.max(width, 1.5)}%` }}>
                <div
                  className="absolute inset-0 rounded-full"
                  style={{ background: hasHighlight ? palette.magnitudeSoft : palette.magnitude }}
                />
                {row.highlight !== undefined && row.highlight > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${(highlightWidth / Math.max(width, 0.001)) * 100}%`,
                      background: palette.magnitude,
                    }}
                  />
                )}
              </div>
            </div>
          </Row>
        );
      })}
    </div>
  );
}

/* -------------------------------- Sparkline ------------------------------ */

export interface SparklineProps {
  values: number[];
  height?: number;
  className?: string;
  ariaLabel?: string;
}

export function Sparkline({ values, height = 28, className, ariaLabel }: SparklineProps) {
  const palette = useChartPalette();
  if (values.length < 2) return null;

  const max = Math.max(...values, 1);
  const step = 100 / (values.length - 1);
  const points = values.map((value, index) => `${index * step},${height - (value / max) * height}`);

  return (
    <svg
      viewBox={`0 0 100 ${height}`}
      preserveAspectRatio="none"
      className={clsx('w-full', className)}
      style={{ height }}
      role="img"
      aria-label={ariaLabel}
    >
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke={palette.magnitude}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* ------------------------------- Donut gauge ----------------------------- */

export interface RingProps {
  /** 0..100; values above 100 fill the ring. */
  percent: number | null;
  size?: number;
  strokeWidth?: number;
  label?: ReactNode;
  className?: string;
}

/** Single-value progress ring for "today's goal". One number, no legend. */
export function Ring({ percent, size = 64, strokeWidth = 6, label, className }: RingProps) {
  const palette = useChartPalette();
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = percent === null ? 0 : Math.max(0, Math.min(100, percent));

  return (
    <div className={clsx('relative inline-flex shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${Math.round(clamped)}% complete`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.grid}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.magnitude}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 600ms ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="nums text-sm font-semibold">{label ?? `${Math.round(clamped)}%`}</span>
      </div>
    </div>
  );
}
