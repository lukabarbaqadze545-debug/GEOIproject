import type { IconName } from '@/components/ui/Icon';

export interface NavItem {
  label: string;
  /** Short label for the phone tab bar, where width is scarce. */
  shortLabel?: string;
  to: string;
  icon: IconName;
  /** `end` routes only match exactly — used for the dashboard at "/". */
  end?: boolean;
  group: 'train' | 'review' | 'write' | 'system';
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: 'dashboard', end: true, group: 'train' },
  { label: 'Daily', to: '/daily', icon: 'calendar', group: 'train' },
  { label: 'Problems', to: '/problems', icon: 'list', group: 'train' },
  { label: 'Topics', to: '/topics', icon: 'layers', group: 'train' },
  { label: 'Contest', to: '/contest', icon: 'trophy', group: 'train' },

  { label: 'Mistake Book', shortLabel: 'Mistakes', to: '/mistakes', icon: 'alert', group: 'review' },
  { label: 'Weekly Reports', shortLabel: 'Weekly', to: '/reports/weekly', icon: 'report', group: 'review' },
  { label: 'Monthly Reports', shortLabel: 'Monthly', to: '/reports/monthly', icon: 'report', group: 'review' },
  { label: 'Analytics', to: '/analytics', icon: 'chart', group: 'review' },

  { label: 'Notebook', to: '/notebook', icon: 'book', group: 'write' },

  { label: 'Settings', to: '/settings', icon: 'settings', group: 'system' },
];

export const NAV_GROUP_LABELS: Record<NavItem['group'], string> = {
  train: 'Train',
  review: 'Review',
  write: 'Write',
  system: '',
};

/** The five destinations that earn a permanent slot on a phone. */
export const MOBILE_PRIMARY: NavItem[] = [
  NAV_ITEMS[0]!,
  NAV_ITEMS[1]!,
  NAV_ITEMS[2]!,
  NAV_ITEMS[4]!,
];

export const MOBILE_SECONDARY: NavItem[] = NAV_ITEMS.filter(
  (item) => !MOBILE_PRIMARY.includes(item),
);
