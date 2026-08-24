/**
 * Georgian terminology map.
 *
 * The app ships in a single language, so there is no key-lookup layer: strings
 * live where they are rendered, exactly as they did in English. What lives
 * *here* is the vocabulary that repeats across screens — the words that must
 * not drift, so "problem" is never ამოცანა on one page and პრობლემა on
 * another.
 *
 * Rules of the road:
 *  - Only **display text** is Georgian. Storage values, enum keys, DB fields,
 *    routes and TypeScript identifiers stay English — see `domain/types.ts`,
 *    where the `*_LABELS` maps are the seam between the two.
 *  - Keep it plain. This is a study tool for a student learning C++, not a
 *    government form: prefer "წავშალოთ?" over heavy officialese.
 *  - Standard competitive-programming terms may keep their English form in
 *    parentheses where that genuinely helps a student read editorials later,
 *    e.g. "დროითი სირთულე (time complexity)". Used sparingly, not everywhere.
 */

/* ------------------------------------------------------------------ */
/* Core vocabulary — the words that must stay identical everywhere      */
/* ------------------------------------------------------------------ */

export const T = {
  /** ამოცანა — never "პრობლემა". */
  problem: 'ამოცანა',
  problems: 'ამოცანები',
  solve: 'ამოხსნა',
  solved: 'ამოხსნილი',
  attempt: 'მცდელობა',
  attempts: 'მცდელობები',
  attempted: 'ნაცადი',
  topic: 'თემა',
  topics: 'თემები',
  studySession: 'სასწავლო სესია',
  studyTime: 'სწავლის დრო',
  mistake: 'შეცდომა',
  mistakes: 'შეცდომები',
  contest: 'ტურნირი',
  contests: 'ტურნირები',
  report: 'ანგარიში',
  reports: 'ანგარიშები',
  task: 'დავალება',
  tasks: 'დავალებები',
  goal: 'მიზანი',
  note: 'ჩანაწერი',
  notes: 'ჩანაწერები',
  day: 'დღე',
  week: 'კვირა',
  month: 'თვე',
} as const;

/* ------------------------------------------------------------------ */
/* Shared actions — buttons and menu items used on many screens         */
/* ------------------------------------------------------------------ */

export const A = {
  save: 'შენახვა',
  cancel: 'გაუქმება',
  delete: 'წაშლა',
  edit: 'რედაქტირება',
  add: 'დამატება',
  close: 'დახურვა',
  open: 'გახსნა',
  search: 'ძებნა',
  filter: 'ფილტრი',
  export: 'ექსპორტი',
  import: 'იმპორტი',
  copy: 'კოპირება',
  back: 'უკან',
  all: 'ყველა',
  none: 'არცერთი',
  today: 'დღეს',
  yesterday: 'გუშინ',
  tomorrow: 'ხვალ',
  loading: 'იტვირთება…',
  retry: 'თავიდან ცდა',
  confirm: 'დადასტურება',
} as const;

/* ------------------------------------------------------------------ */
/* Timer vocabulary                                                     */
/* ------------------------------------------------------------------ */

export const TIMER = {
  start: 'დაწყება',
  pause: 'პაუზა',
  resume: 'გაგრძელება',
  stop: 'დასრულება',
  running: 'მიმდინარეობს',
  paused: 'დაპაუზებულია',
  recovered: 'აღდგენილია',
  finished: 'დასრულებულია',
} as const;

/* ------------------------------------------------------------------ */
/* Empty-state phrasing                                                 */
/* ------------------------------------------------------------------ */

export const EMPTY = {
  noData: 'მონაცემები არ არის',
  nothingYet: 'ჯერ არაფერია',
  nothingFound: 'ვერაფერი მოიძებნა',
} as const;
