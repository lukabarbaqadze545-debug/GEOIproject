/** Duration formatting and parsing. All durations are seconds unless noted. */

/** `1h 24m` / `24m` / `48s`. Compact, for dense UI. */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}

/** `01:23:45` / `23:45` — for live timers. */
export function formatClockDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Hours with one decimal, e.g. `6.5h`. */
export function formatHours(seconds: number, digits = 1): string {
  return `${(seconds / 3600).toFixed(digits)}h`;
}

export function hours(seconds: number): number {
  return seconds / 3600;
}

export function minutesToSeconds(minutes: number): number {
  return Math.round(minutes * 60);
}

export function secondsToMinutes(seconds: number): number {
  return Math.round(seconds / 60);
}

/**
 * Parse human duration input: `90`, `90m`, `1h30`, `1h 30m`, `1:30`, `2h`.
 * Bare numbers are minutes. Returns seconds, or null when unparseable.
 */
export function parseDuration(input: string): number | null {
  const raw = input.trim().toLowerCase();
  if (!raw) return null;

  const colon = /^(\d+):([0-5]?\d)(?::([0-5]?\d))?$/.exec(raw);
  if (colon) {
    const a = Number(colon[1]);
    const b = Number(colon[2]);
    const c = colon[3] === undefined ? null : Number(colon[3]);
    // `1:30:00` is h:m:s; `1:30` is h:m.
    return c === null ? a * 3600 + b * 60 : a * 3600 + b * 60 + c;
  }

  if (/^\d+(\.\d+)?$/.test(raw)) return Math.round(Number(raw) * 60);

  const unit = /^(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\s*(\d+(?:\.\d+)?)?\s*m?(?:in(?:utes?)?)?$/.exec(raw);
  if (unit) {
    const h = Number(unit[1]);
    const m = unit[2] === undefined ? 0 : Number(unit[2]);
    return Math.round(h * 3600 + m * 60);
  }

  const mins = /^(\d+(?:\.\d+)?)\s*m(?:in(?:utes?)?)?$/.exec(raw);
  if (mins) return Math.round(Number(mins[1]) * 60);

  const secs = /^(\d+(?:\.\d+)?)\s*s(?:ec(?:onds?)?)?$/.exec(raw);
  if (secs) return Math.round(Number(secs[1]));

  return null;
}

/** Percentage 0..100 (uncapped) or null when there is nothing to divide by. */
export function percent(value: number, total: number): number | null {
  if (!total) return null;
  return (value / total) * 100;
}

export function formatPercent(fraction: number | null, digits = 0): string {
  if (fraction === null || Number.isNaN(fraction)) return '—';
  return `${(fraction * 100).toFixed(digits)}%`;
}

/** Signed delta for comparisons: `+16%`, `-4%`, `even`. */
export function formatDelta(delta: number | null, digits = 0, suffix = '%'): string {
  if (delta === null || Number.isNaN(delta)) return '—';
  const rounded = Number(delta.toFixed(digits));
  if (rounded === 0) return `0${suffix}`;
  return `${rounded > 0 ? '+' : ''}${rounded}${suffix}`;
}
