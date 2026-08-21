/**
 * Chart palette.
 *
 * These are NOT the UI accent colours. The interface palette is tuned for text
 * and surfaces; chart marks need their own steps, validated against the chart
 * surface in both themes.
 *
 * The result mix is an *ordinal* scale, not a set of unrelated categories:
 * no help → hint → editorial → not solved. So it uses one hue stepped by
 * lightness (which is colour-vision-safe by construction) plus a reserved
 * neutral for the two "not solved" states — the standard reservation for an
 * "absence" bucket. Verified with the skill's validator:
 *
 *   dark  ramp #5eead4,#2dd4bf,#0d9488 on #111a23 — all ordinal checks pass
 *   light ramp #134e4a,#0f766e,#14b8a6 on #ffffff — all ordinal checks pass
 *
 * and every neutral clears 3:1 against its surface.
 */
import type { ProblemResult } from '@/domain/types';

export type ChartTheme = 'dark' | 'light';

export interface ChartPalette {
  /** Single-series magnitude marks (study time, mistake counts, topic bars). */
  magnitude: string;
  magnitudeSoft: string;
  /** Ordered result-mix scale, best first. */
  result: Record<ProblemResult, string>;
  grid: string;
  axis: string;
  surface: string;
  target: string;
  positive: string;
  negative: string;
}

const DARK: ChartPalette = {
  magnitude: '#2dd4bf',
  magnitudeSoft: '#134e4a',
  result: {
    solved_independently: '#5eead4',
    solved_with_hint: '#2dd4bf',
    solved_after_editorial: '#0d9488',
    unsolved: '#8b9bad',
    retry_later: '#5f6f81',
  },
  grid: 'rgba(148, 163, 184, 0.14)',
  axis: '#62778c',
  surface: '#111a23',
  target: '#fbbf24',
  positive: '#34d399',
  negative: '#f87171',
};

const LIGHT: ChartPalette = {
  magnitude: '#0d9488',
  magnitudeSoft: '#ccece7',
  result: {
    solved_independently: '#134e4a',
    solved_with_hint: '#0f766e',
    solved_after_editorial: '#14b8a6',
    unsolved: '#475569',
    retry_later: '#7d8b9c',
  },
  grid: 'rgba(71, 85, 105, 0.14)',
  axis: '#7c8b9c',
  surface: '#ffffff',
  target: '#b47100',
  positive: '#0f9d63',
  negative: '#d64545',
};

export function chartPalette(theme: ChartTheme): ChartPalette {
  return theme === 'light' ? LIGHT : DARK;
}

/** Result order used by every legend and stack, best outcome first. */
export const RESULT_ORDER: ProblemResult[] = [
  'solved_independently',
  'solved_with_hint',
  'solved_after_editorial',
  'unsolved',
  'retry_later',
];
