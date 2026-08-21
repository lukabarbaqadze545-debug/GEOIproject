import type { ReportKind } from '@/domain/types';

/** Built-in prompts. Users may reorder or add to these but never lose them. */
export const WEEKLY_SECTIONS: string[] = [
  'What I learned',
  'What was difficult',
  'What I improved',
  'Important mistakes',
  'Problems I am proud of solving',
  'Weakest area this week',
  'Strongest improvement',
  'What needs more work',
  'Goals for next week',
];

export const MONTHLY_SECTIONS: string[] = [
  'Biggest achievements',
  'What improved',
  'What did not improve enough',
  'Biggest weaknesses',
  'Most important lessons',
  "Next month's priorities",
  'Personal reflection',
];

export function defaultSections(kind: ReportKind): string[] {
  return kind === 'weekly' ? WEEKLY_SECTIONS : MONTHLY_SECTIONS;
}
