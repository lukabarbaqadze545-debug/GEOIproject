/**
 * Calendar helpers.
 *
 * Everything here works on *local* calendar days. `DateKey` strings are
 * `YYYY-MM-DD` and are compared lexicographically, which is why no parsing is
 * needed in hot paths. Weeks are ISO-8601: Monday-first, and the week that
 * contains January 4th is week 1.
 */
import type { DateKey, MonthKey, WeekKey } from '@/domain/types';

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** Local calendar day of a Date (or now). */
export function toDateKey(d: Date = new Date()): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parse a `YYYY-MM-DD` into a local Date at midnight. */
export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function todayKey(): DateKey {
  return toDateKey(new Date());
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = fromDateKey(key);
  return toDateKey(d) === key;
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = fromDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

export function addMonths(key: MonthKey, months: number): MonthKey {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, (m ?? 1) - 1 + months, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** Whole days from `a` to `b` (b - a). Negative when b precedes a. */
export function daysBetween(a: DateKey, b: DateKey): number {
  const ms = fromDateKey(b).getTime() - fromDateKey(a).getTime();
  return Math.round(ms / 86_400_000);
}

/** Monday of the ISO week containing `key`. */
export function startOfWeek(key: DateKey): DateKey {
  const d = fromDateKey(key);
  // getDay(): 0=Sun..6=Sat. Shift so Monday is 0.
  const offset = (d.getDay() + 6) % 7;
  return addDays(key, -offset);
}

export function endOfWeek(key: DateKey): DateKey {
  return addDays(startOfWeek(key), 6);
}

/**
 * ISO-8601 week number and week-year. The week-year can differ from the
 * calendar year for days at either end of January/December.
 */
export function isoWeekParts(key: DateKey): { year: number; week: number } {
  const d = fromDateKey(key);
  // Move to the Thursday of this week: the ISO week-year is that Thursday's year.
  const thursday = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  thursday.setDate(thursday.getDate() - ((d.getDay() + 6) % 7) + 3);
  const year = thursday.getFullYear();
  const firstThursday = new Date(year, 0, 4);
  firstThursday.setDate(firstThursday.getDate() - ((firstThursday.getDay() + 6) % 7) + 3);
  const week = 1 + Math.round((thursday.getTime() - firstThursday.getTime()) / (7 * 86_400_000));
  return { year, week };
}

export function toWeekKey(key: DateKey): WeekKey {
  const { year, week } = isoWeekParts(key);
  return `${year}-W${pad(week)}`;
}

export function currentWeekKey(): WeekKey {
  return toWeekKey(todayKey());
}

/** Inclusive `[start, end]` day range of an ISO week key. */
export function weekRange(weekKey: WeekKey): { start: DateKey; end: DateKey } {
  const m = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!m) throw new Error(`Invalid week key: ${weekKey}`);
  const year = Number(m[1]);
  const week = Number(m[2]);
  // Jan 4th is always in ISO week 1.
  const jan4 = new Date(year, 0, 4);
  const week1Monday = new Date(year, 0, 4 - ((jan4.getDay() + 6) % 7));
  const monday = new Date(week1Monday);
  monday.setDate(monday.getDate() + (week - 1) * 7);
  const start = toDateKey(monday);
  return { start, end: addDays(start, 6) };
}

export function addWeeks(weekKey: WeekKey, delta: number): WeekKey {
  const { start } = weekRange(weekKey);
  return toWeekKey(addDays(start, delta * 7));
}

export function toMonthKey(key: DateKey): MonthKey {
  return key.slice(0, 7);
}

export function currentMonthKey(): MonthKey {
  return toMonthKey(todayKey());
}

/** Inclusive `[start, end]` day range of a `YYYY-MM` key. */
export function monthRange(monthKey: MonthKey): { start: DateKey; end: DateKey } {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) throw new Error(`Invalid month key: ${monthKey}`);
  const year = Number(m[1]);
  const month = Number(m[2]);
  const last = new Date(year, month, 0).getDate();
  return { start: `${m[1]}-${m[2]}-01`, end: `${m[1]}-${m[2]}-${pad(last)}` };
}

/** Every day in an inclusive range, ascending. Capped to avoid runaway loops. */
export function eachDay(start: DateKey, end: DateKey, max = 400): DateKey[] {
  const out: DateKey[] = [];
  let cur = start;
  while (cur <= end && out.length < max) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export function isInRange(key: DateKey, start: DateKey, end: DateKey): boolean {
  return key >= start && key <= end;
}

/* -------------------------- formatting -------------------------- */

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatDateLong(key: DateKey): string {
  const d = fromDateKey(key);
  return `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatDateMedium(key: DateKey): string {
  const d = fromDateKey(key);
  return `${MONTHS[d.getMonth()]?.slice(0, 3)} ${d.getDate()}, ${d.getFullYear()}`;
}

export function formatDateShort(key: DateKey): string {
  const d = fromDateKey(key);
  return `${MONTHS[d.getMonth()]?.slice(0, 3)} ${d.getDate()}`;
}

export function formatWeekday(key: DateKey, short = true): string {
  const name = DAYS[fromDateKey(key).getDay()] ?? '';
  return short ? name.slice(0, 3) : name;
}

export function formatMonthLong(monthKey: MonthKey): string {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1]} ${y}`;
}

export function formatWeekLabel(weekKey: WeekKey): string {
  const { start, end } = weekRange(weekKey);
  const a = fromDateKey(start);
  const b = fromDateKey(end);
  const left = `${MONTHS[a.getMonth()]?.slice(0, 3)} ${a.getDate()}`;
  const right =
    a.getMonth() === b.getMonth()
      ? `${b.getDate()}`
      : `${MONTHS[b.getMonth()]?.slice(0, 3)} ${b.getDate()}`;
  return `${left} – ${right}, ${b.getFullYear()}`;
}

/** "Today", "Yesterday", "Tomorrow" or a medium date. */
export function relativeDayLabel(key: DateKey, reference: DateKey = todayKey()): string {
  const diff = daysBetween(reference, key);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return formatDateMedium(key);
}

export function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "3m ago" / "2h ago" / "Aug 4" — for last-edited stamps. */
export function timeAgo(ts: number, now: number = Date.now()): string {
  const sec = Math.max(0, Math.round((now - ts) / 1000));
  if (sec < 45) return 'just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.round(hr / 24);
  if (days < 7) return `${days}d ago`;
  return formatDateMedium(toDateKey(new Date(ts)));
}
