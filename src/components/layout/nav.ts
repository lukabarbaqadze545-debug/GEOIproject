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

// Routes stay English — they are URLs, not copy. Only `label` is translated.
export const NAV_ITEMS: NavItem[] = [
  { label: 'მთავარი', to: '/', icon: 'dashboard', end: true, group: 'train' },
  { label: 'დღიური', to: '/daily', icon: 'calendar', group: 'train' },
  { label: 'ამოცანები', to: '/problems', icon: 'list', group: 'train' },
  { label: 'თემები', to: '/topics', icon: 'layers', group: 'train' },
  { label: 'ტურნირი', to: '/contest', icon: 'trophy', group: 'train' },

  { label: 'შეცდომების ჟურნალი', shortLabel: 'შეცდომები', to: '/mistakes', icon: 'alert', group: 'review' },
  { label: 'კვირის ანგარიშები', shortLabel: 'კვირა', to: '/reports/weekly', icon: 'report', group: 'review' },
  { label: 'თვის ანგარიშები', shortLabel: 'თვე', to: '/reports/monthly', icon: 'report', group: 'review' },
  { label: 'ანალიტიკა', to: '/analytics', icon: 'chart', group: 'review' },

  { label: 'რვეული', to: '/notebook', icon: 'book', group: 'write' },

  { label: 'პარამეტრები', to: '/settings', icon: 'settings', group: 'system' },
];

export const NAV_GROUP_LABELS: Record<NavItem['group'], string> = {
  train: 'ვარჯიში',
  review: 'გამეორება',
  write: 'ჩანაწერები',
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
