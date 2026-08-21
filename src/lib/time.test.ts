import { describe, expect, it } from 'vitest';
import { formatClockDuration, formatDelta, formatDuration, formatHours, formatPercent, parseDuration, percent } from './time';

describe('formatDuration', () => {
  it('formats seconds, minutes and hours', () => {
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(90)).toBe('1m');
    expect(formatDuration(1500)).toBe('25m');
    expect(formatDuration(3600)).toBe('1h');
    expect(formatDuration(5040)).toBe('1h 24m');
    expect(formatDuration(0)).toBe('0s');
  });

  it('clamps negatives', () => {
    expect(formatDuration(-100)).toBe('0s');
  });
});

describe('formatClockDuration', () => {
  it('formats a live timer readout', () => {
    expect(formatClockDuration(0)).toBe('00:00');
    expect(formatClockDuration(65)).toBe('01:05');
    expect(formatClockDuration(3661)).toBe('1:01:01');
  });
});

describe('formatHours', () => {
  it('renders one decimal by default', () => {
    expect(formatHours(5400)).toBe('1.5h');
    expect(formatHours(0)).toBe('0.0h');
  });
});

describe('parseDuration', () => {
  it('treats bare numbers as minutes', () => {
    expect(parseDuration('90')).toBe(5400);
    expect(parseDuration('1.5')).toBe(90);
  });

  it('parses unit suffixes', () => {
    expect(parseDuration('45m')).toBe(2700);
    expect(parseDuration('2h')).toBe(7200);
    expect(parseDuration('1h30m')).toBe(5400);
    expect(parseDuration('1h 30')).toBe(5400);
    expect(parseDuration('30s')).toBe(30);
  });

  it('parses colon notation', () => {
    expect(parseDuration('1:30')).toBe(5400);
    expect(parseDuration('0:45')).toBe(2700);
    expect(parseDuration('1:30:30')).toBe(5430);
  });

  it('returns null for junk', () => {
    expect(parseDuration('')).toBeNull();
    expect(parseDuration('soon')).toBeNull();
    expect(parseDuration('--')).toBeNull();
  });
});

describe('percentages', () => {
  it('returns null instead of dividing by zero', () => {
    expect(percent(5, 0)).toBeNull();
    expect(percent(5, 10)).toBe(50);
  });

  it('renders an em dash for unknown rates', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(0.583)).toBe('58%');
    expect(formatPercent(0.583, 1)).toBe('58.3%');
  });

  it('signs deltas', () => {
    expect(formatDelta(12)).toBe('+12%');
    expect(formatDelta(-4)).toBe('-4%');
    expect(formatDelta(0)).toBe('0%');
    expect(formatDelta(null)).toBe('—');
  });
});
