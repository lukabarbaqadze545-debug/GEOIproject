import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  addWeeks,
  daysBetween,
  eachDay,
  endOfWeek,
  formatWeekLabel,
  fromDateKey,
  isValidDateKey,
  isoWeekParts,
  monthRange,
  relativeDayLabel,
  startOfWeek,
  timeAgo,
  toDateKey,
  toMonthKey,
  toWeekKey,
  weekRange,
} from './date';

describe('date keys', () => {
  it('round-trips a local date', () => {
    const d = new Date(2026, 7, 21, 15, 30);
    expect(toDateKey(d)).toBe('2026-08-21');
    expect(toDateKey(fromDateKey('2026-08-21'))).toBe('2026-08-21');
  });

  it('pads single-digit months and days', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('validates real calendar dates only', () => {
    expect(isValidDateKey('2026-02-28')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('2024-02-29')).toBe(true); // leap year
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('nonsense')).toBe(false);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-08-31', 1)).toBe('2026-09-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('measures whole days between dates', () => {
    expect(daysBetween('2026-08-21', '2026-08-28')).toBe(7);
    expect(daysBetween('2026-08-28', '2026-08-21')).toBe(-7);
    expect(daysBetween('2026-08-21', '2026-08-21')).toBe(0);
  });
});

describe('ISO weeks', () => {
  it('starts weeks on Monday', () => {
    // 2026-08-21 is a Friday.
    expect(startOfWeek('2026-08-21')).toBe('2026-08-17');
    expect(endOfWeek('2026-08-21')).toBe('2026-08-23');
    // A Monday is its own week start.
    expect(startOfWeek('2026-08-17')).toBe('2026-08-17');
    // A Sunday belongs to the week that began the previous Monday.
    expect(startOfWeek('2026-08-23')).toBe('2026-08-17');
  });

  it('computes ISO week numbers', () => {
    expect(isoWeekParts('2026-01-01')).toEqual({ year: 2026, week: 1 });
    expect(isoWeekParts('2026-08-21').week).toBe(34);
    // 2027-01-01 is a Friday, so it is still ISO week 53 of 2026.
    expect(isoWeekParts('2027-01-01')).toEqual({ year: 2026, week: 53 });
    // 2023-01-01 is a Sunday: ISO week 52 of 2022.
    expect(isoWeekParts('2023-01-01')).toEqual({ year: 2022, week: 52 });
  });

  it('round-trips week keys to ranges', () => {
    const key = toWeekKey('2026-08-21');
    expect(key).toBe('2026-W34');
    expect(weekRange(key)).toEqual({ start: '2026-08-17', end: '2026-08-23' });
  });

  it('round-trips every day of a year through week key and back', () => {
    let date = '2026-01-01';
    while (date <= '2026-12-31') {
      const { start, end } = weekRange(toWeekKey(date));
      expect(date >= start && date <= end).toBe(true);
      date = addDays(date, 1);
    }
  });

  it('moves between weeks across a year boundary', () => {
    expect(addWeeks('2026-W01', -1)).toBe('2025-W52');
    expect(addWeeks('2026-W34', 2)).toBe('2026-W36');
  });

  it('rejects malformed week keys', () => {
    expect(() => weekRange('2026-34')).toThrow();
  });

  it('formats a readable week label', () => {
    expect(formatWeekLabel('2026-W34')).toBe('Aug 17 – 23, 2026');
    // Spanning two months shows both.
    expect(formatWeekLabel('2026-W40')).toContain('Sep');
  });
});

describe('months', () => {
  it('derives month keys and ranges', () => {
    expect(toMonthKey('2026-08-21')).toBe('2026-08');
    expect(monthRange('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(monthRange('2024-02')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
    expect(monthRange('2026-12')).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  });

  it('adds months across a year boundary', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
  });
});

describe('ranges and labels', () => {
  it('enumerates inclusive day ranges', () => {
    expect(eachDay('2026-08-17', '2026-08-23')).toHaveLength(7);
    expect(eachDay('2026-08-17', '2026-08-17')).toEqual(['2026-08-17']);
    expect(eachDay('2026-08-20', '2026-08-17')).toEqual([]);
  });

  it('labels days relative to a reference', () => {
    expect(relativeDayLabel('2026-08-21', '2026-08-21')).toBe('Today');
    expect(relativeDayLabel('2026-08-20', '2026-08-21')).toBe('Yesterday');
    expect(relativeDayLabel('2026-08-22', '2026-08-21')).toBe('Tomorrow');
    expect(relativeDayLabel('2026-08-01', '2026-08-21')).toBe('Aug 1, 2026');
  });

  it('formats relative timestamps', () => {
    const now = Date.now();
    expect(timeAgo(now, now)).toBe('just now');
    expect(timeAgo(now - 5 * 60_000, now)).toBe('5m ago');
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe('3h ago');
    expect(timeAgo(now - 2 * 86_400_000, now)).toBe('2d ago');
  });
});
