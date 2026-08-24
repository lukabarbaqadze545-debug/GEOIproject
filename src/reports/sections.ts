import type { ReportKind } from '@/domain/types';

/** Built-in prompts. Users may reorder or add to these but never lose them. */
export const WEEKLY_SECTIONS: string[] = [
  'რა ვისწავლე',
  'რა გამიჭირდა',
  'რა გავაუმჯობესე',
  'მნიშვნელოვანი შეცდომები',
  'ამოცანები, რომელთა ამოხსნითაც ვამაყობ',
  'ამ კვირის ყველაზე სუსტი მხარე',
  'ყველაზე დიდი წინსვლა',
  'რას სჭირდება მეტი მუშაობა',
  'მიზნები შემდეგი კვირისთვის',
];

export const MONTHLY_SECTIONS: string[] = [
  'ყველაზე დიდი მიღწევები',
  'რა გაუმჯობესდა',
  'რა ვერ გაუმჯობესდა საკმარისად',
  'ყველაზე დიდი სისუსტეები',
  'ყველაზე მნიშვნელოვანი დასკვნები',
  'შემდეგი თვის პრიორიტეტები',
  'პირადი შეჯამება',
];

export function defaultSections(kind: ReportKind): string[] {
  return kind === 'weekly' ? WEEKLY_SECTIONS : MONTHLY_SECTIONS;
}
