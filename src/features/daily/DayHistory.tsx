/**
 * Month calendar for browsing past days.
 *
 * Each cell is shaded by how much focused study happened that day, so a month
 * of consistency (or a gap) is visible without reading a single number.
 */
import { useState } from 'react';
import clsx from 'clsx';
import { Button, Card, CardBody, CardHeader } from '@/components/ui/primitives';
import { useChartPalette } from '@/components/charts/useChartTheme';
import {
  addMonths,
  currentMonthKey,
  eachDay,
  formatMonthLong,
  fromDateKey,
  monthRange,
  todayKey,
} from '@/lib/date';
import { formatDuration } from '@/lib/time';
import type { DailyGoal, DateKey, Problem, StudySession } from '@/domain/types';

export interface DayHistoryProps {
  selected: DateKey;
  goals: DailyGoal[];
  sessions: StudySession[];
  problems: Problem[];
  onSelect: (date: DateKey) => void;
  className?: string;
}

const WEEKDAYS = ['ორ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ', 'კვი'];

export function DayHistory({ selected, goals, sessions, problems, onSelect, className }: DayHistoryProps) {
  const [month, setMonth] = useState(() => selected.slice(0, 7));
  const palette = useChartPalette();
  const today = todayKey();

  const { start, end } = monthRange(month);
  const days = eachDay(start, end);

  const secondsByDate = new Map<DateKey, number>();
  for (const session of sessions) {
    secondsByDate.set(session.date, (secondsByDate.get(session.date) ?? 0) + session.seconds);
  }
  const problemsByDate = new Map<DateKey, number>();
  for (const problem of problems) {
    problemsByDate.set(problem.dateAttempted, (problemsByDate.get(problem.dateAttempted) ?? 0) + 1);
  }
  const plannedDates = new Set(goals.map((g) => g.date));

  const maxSeconds = Math.max(...[...secondsByDate.values()], 3600);
  // Monday-first offset for the leading blanks.
  const leadingBlanks = (fromDateKey(start).getDay() + 6) % 7;

  return (
    <Card className={className}>
      <CardHeader
        title={formatMonthLong(month)}
        icon="calendar"
        action={
          <>
            <Button
              size="sm"
              variant="ghost"
              icon="chevronLeft"
              iconOnly
              aria-label="წინა თვე"
              onClick={() => setMonth(addMonths(month, -1))}
            />
            <Button size="sm" variant="ghost" onClick={() => setMonth(currentMonthKey())}>
              დღეს
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon="chevronRight"
              iconOnly
              aria-label="შემდეგი თვე"
              onClick={() => setMonth(addMonths(month, 1))}
            />
          </>
        }
      />
      <CardBody>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day, index) => (
            <div key={index} className="pb-1 text-center text-[10px] font-medium text-dim">
              {day}
            </div>
          ))}

          {Array.from({ length: leadingBlanks }, (_, i) => (
            <div key={`blank-${i}`} />
          ))}

          {days.map((date) => {
            const seconds = secondsByDate.get(date) ?? 0;
            const count = problemsByDate.get(date) ?? 0;
            const planned = plannedDates.has(date);
            const isSelected = date === selected;
            const isToday = date === today;
            const intensity = seconds > 0 ? 0.18 + (seconds / maxSeconds) * 0.82 : 0;

            return (
              <button
                key={date}
                type="button"
                onClick={() => onSelect(date)}
                title={`${date}${seconds ? ` · ${formatDuration(seconds)}` : ''}${count ? ` · ${count} problem${count === 1 ? '' : 's'}` : ''}${planned ? ' · planned' : ''}`}
                className={clsx(
                  'relative flex aspect-square min-h-9 flex-col items-center justify-center rounded-md border text-xs transition-colors',
                  isSelected
                    ? 'border-accent ring-1 ring-accent'
                    : isToday
                      ? 'border-border-strong'
                      : 'border-transparent hover:border-border-strong',
                )}
                style={{
                  background:
                    intensity > 0
                      ? `color-mix(in oklab, ${palette.magnitude} ${Math.round(intensity * 45)}%, transparent)`
                      : undefined,
                }}
              >
                <span className={clsx('nums', seconds > 0 ? 'font-medium text-text' : 'text-dim')}>
                  {Number(date.slice(-2))}
                </span>
                {planned && (
                  <span
                    className="absolute bottom-1 h-1 w-1 rounded-full"
                    style={{ background: seconds > 0 ? palette.magnitude : palette.axis }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border pt-3 text-[11px] text-dim">
          <span className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ background: `color-mix(in oklab, ${palette.magnitude} 45%, transparent)` }}
            />
            ფოკუსირებული სწავლა
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1 w-1 rounded-full" style={{ background: palette.axis }} />
            დღეს აქვს გეგმა
          </span>
        </div>
      </CardBody>
    </Card>
  );
}
