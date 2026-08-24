/**
 * Domain model for the GEOI Training OS.
 *
 * Every persisted entity lives here. Rules of the road:
 *  - Dates that identify a *day* are ISO calendar strings `YYYY-MM-DD` (local).
 *  - Instants are epoch milliseconds (`number`).
 *  - Durations are always seconds, suffixed `Seconds`, unless the field is a
 *    user-facing *target*, which is in minutes and suffixed `Minutes`.
 *  - Every record carries `createdAt` / `updatedAt` so sync can be added later
 *    without a migration of the record shape.
 */

export type ID = string;
/** `YYYY-MM-DD` in the user's local calendar. */
export type DateKey = string;
/** ISO-8601 week identifier, e.g. `2026-W34`. */
export type WeekKey = string;
/** Calendar month identifier, e.g. `2026-08`. */
export type MonthKey = string;

/** Fields shared by every stored record. */
export interface BaseRecord {
  id: ID;
  createdAt: number;
  updatedAt: number;
}

/* ------------------------------------------------------------------ */
/* Problems                                                            */
/* ------------------------------------------------------------------ */

export const PROBLEM_RESULTS = [
  'solved_independently',
  'solved_with_hint',
  'solved_after_editorial',
  'unsolved',
  'retry_later',
] as const;
export type ProblemResult = (typeof PROBLEM_RESULTS)[number];

export const PROBLEM_RESULT_LABELS: Record<ProblemResult, string> = {
  solved_independently: 'დამოუკიდებლად ამოხსნილი',
  solved_with_hint: 'მინიშნებით ამოხსნილი',
  solved_after_editorial: 'განხილვის შემდეგ ამოხსნილი',
  unsolved: 'ამოუხსნელი',
  retry_later: 'მოგვიანებით ვცადო',
};

/** Results that count as "the problem is done", for rate calculations. */
export const SOLVED_RESULTS: ProblemResult[] = [
  'solved_independently',
  'solved_with_hint',
  'solved_after_editorial',
];

export const DIFFICULTIES = ['very_easy', 'easy', 'medium', 'hard', 'very_hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  very_easy: 'ძალიან მარტივი',
  easy: 'მარტივი',
  medium: 'საშუალო',
  hard: 'რთული',
  very_hard: 'ძალიან რთული',
};

/** Ordinal weight used when averaging difficulty across a period. */
export const DIFFICULTY_WEIGHT: Record<Difficulty, number> = {
  very_easy: 1,
  easy: 2,
  medium: 3,
  hard: 4,
  very_hard: 5,
};

export interface Problem extends BaseRecord {
  title: string;
  source: string;
  url: string;
  topicId: ID | null;
  subtopic: string;
  difficulty: Difficulty;
  /** Rating from the judge, when the source publishes one (e.g. CF 1200). */
  rating: number | null;
  dateAttempted: DateKey;
  result: ProblemResult;
  /** Total time on the problem, in seconds — timer output plus manual edits. */
  timeSpentSeconds: number;
  attempts: number;
  wrongAnswers: number;
  timeLimitExceeded: number;
  implementationMistakes: number;
  lesson: string;
  notes: string;
  needsRevision: boolean;
  revisionDoneAt: number | null;
  tags: string[];
  /** Set when the problem was created from a contest or an upsolve item. */
  contestId: ID | null;
}

/* ------------------------------------------------------------------ */
/* Topics / curriculum                                                 */
/* ------------------------------------------------------------------ */

export const TOPIC_STATUSES = [
  'not_started',
  'learning',
  'practicing',
  'comfortable',
  'strong',
  'needs_review',
] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number];

export const TOPIC_STATUS_LABELS: Record<TopicStatus, string> = {
  not_started: 'არ დაწყებულა',
  learning: 'სწავლის პროცესში',
  practicing: 'ვარჯიში',
  comfortable: 'თავს კარგად ვგრძნობ',
  strong: 'ძლიერი',
  needs_review: 'გამეორება სჭირდება',
};

export interface Topic extends BaseRecord {
  name: string;
  /** Grouping headline, e.g. "C++" or "Algorithmic foundations". */
  category: string;
  status: TopicStatus;
  /** Sort order inside its category. */
  order: number;
  notes: string;
  lastPracticedAt: DateKey | null;
  /** Free-form resource links the user collects for this topic. */
  resources: string[];
}

/* ------------------------------------------------------------------ */
/* Daily goals                                                         */
/* ------------------------------------------------------------------ */

export const PRIORITIES = ['low', 'normal', 'high'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'დაბალი',
  normal: 'ჩვეულებრივი',
  high: 'მაღალი',
};

export interface DailyTask {
  id: ID;
  text: string;
  done: boolean;
  estimatedMinutes: number;
  priority: Priority;
  topicId: ID | null;
  completedAt: number | null;
}

/** End-of-day reflection. Empty strings mean "not written yet". */
export interface DailyReflection {
  learned: string;
  difficult: string;
  improved: string;
  mistakes: string;
  review: string;
  thoughts: string;
}

export const EMPTY_REFLECTION: DailyReflection = {
  learned: '',
  difficult: '',
  improved: '',
  mistakes: '',
  review: '',
  thoughts: '',
};

export interface DailyGoal extends BaseRecord {
  /** Unique per day — one plan per calendar date. */
  date: DateKey;
  title: string;
  goal: string;
  topicIds: ID[];
  tasks: DailyTask[];
  targetStudyMinutes: number;
  targetProblems: number;
  notes: string;
  priority: Priority;
  estimatedMinutes: number;
  reflection: DailyReflection;
  /** Set when the user explicitly closes the day out. */
  closedAt: number | null;
}

/* ------------------------------------------------------------------ */
/* Study sessions — the single source of truth for focused time        */
/* ------------------------------------------------------------------ */

export const SESSION_KINDS = ['study', 'problem', 'contest', 'review'] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];

export const SESSION_KIND_LABELS: Record<SessionKind, string> = {
  study: 'სწავლა',
  problem: 'ამოცანა',
  contest: 'ტურნირი',
  review: 'გამეორება',
};

/**
 * A completed block of focused work. Problem timers, contest runs and plain
 * study timers all land here, so "focused hours" has exactly one definition.
 */
export interface StudySession extends BaseRecord {
  date: DateKey;
  kind: SessionKind;
  startedAt: number;
  endedAt: number;
  seconds: number;
  topicId: ID | null;
  problemId: ID | null;
  contestId: ID | null;
  label: string;
  note: string;
  /** True when the row was typed in by hand rather than produced by a timer. */
  manual: boolean;
}

/* ------------------------------------------------------------------ */
/* Timer                                                               */
/* ------------------------------------------------------------------ */

/**
 * Persisted timer. Elapsed time is never stored as a ticking number: it is
 * `accumulatedSeconds` plus, when running, the wall-clock delta since
 * `lastStartedAt`. That survives refreshes, sleep and tab suspension.
 */
export interface TimerRecord extends BaseRecord {
  kind: SessionKind;
  label: string;
  running: boolean;
  /** Epoch ms of the most recent start/resume; null while paused. */
  lastStartedAt: number | null;
  accumulatedSeconds: number;
  topicId: ID | null;
  problemId: ID | null;
  contestId: ID | null;
  /**
   * The calendar day the current run began on. Refreshed when an idle timer is
   * started, so a reused row never attributes today's work to an older day.
   * This is the day the resulting `StudySession` is filed under — see
   * `timersRepo.stop` for the midnight rule.
   */
  startedDate: DateKey;
  /**
   * Epoch ms of the *first* start of this run, kept across pause/resume so a
   * recovery prompt can honestly say "Started: 14:32".
   *
   * Optional: rows written before this field existed simply lack it, and
   * `timerStartedAt()` falls back for them. Never used for elapsed arithmetic.
   */
  firstStartedAt?: number | null;
}

/* ------------------------------------------------------------------ */
/* Contests                                                            */
/* ------------------------------------------------------------------ */

export const CONTEST_STATUSES = ['planned', 'running', 'finished'] as const;
export type ContestStatus = (typeof CONTEST_STATUSES)[number];

export const CONTEST_PROBLEM_STATUSES = [
  'not_attempted',
  'attempted',
  'partial',
  'solved',
] as const;
export type ContestProblemStatus = (typeof CONTEST_PROBLEM_STATUSES)[number];

export const CONTEST_PROBLEM_STATUS_LABELS: Record<ContestProblemStatus, string> = {
  not_attempted: 'არ მიმიცდია',
  attempted: 'ნაცადი',
  partial: 'ნაწილობრივ',
  solved: 'ამოხსნილი',
};

export interface ContestProblem {
  id: ID;
  label: string;
  title: string;
  url: string;
  topicId: ID | null;
  status: ContestProblemStatus;
  /** Seconds spent inside the contest on this problem. */
  seconds: number;
  attempts: number;
  points: number | null;
  maxPoints: number | null;
  notes: string;
  /** Problem record created when upsolving, if any. */
  upsolvedProblemId: ID | null;
}

export interface Contest extends BaseRecord {
  name: string;
  source: string;
  date: DateKey;
  durationMinutes: number;
  status: ContestStatus;
  startedAt: number | null;
  endedAt: number | null;
  /** Accumulated seconds actually spent, so a paused/resumed contest is exact. */
  elapsedSeconds: number;
  problems: ContestProblem[];
  score: number | null;
  maxScore: number | null;
  notes: string;
  review: string;
}

export interface UpsolveItem extends BaseRecord {
  contestId: ID | null;
  contestName: string;
  problemLabel: string;
  title: string;
  url: string;
  topicId: ID | null;
  reason: string;
  done: boolean;
  doneAt: number | null;
  /** Problem record created when the upsolve was completed. */
  problemId: ID | null;
}

/* ------------------------------------------------------------------ */
/* Mistake book                                                        */
/* ------------------------------------------------------------------ */

export const MISTAKE_CATEGORIES = [
  'no_idea',
  'wrong_complexity',
  'wrong_algorithm',
  'implementation_bug',
  'indexing_error',
  'edge_case',
  'integer_overflow',
  'misread_statement',
  'debugging',
  'mathematics',
  'data_structure',
  'time_management',
  'other',
] as const;
export type MistakeCategory = (typeof MISTAKE_CATEGORIES)[number];

export const MISTAKE_CATEGORY_LABELS: Record<MistakeCategory, string> = {
  no_idea: 'იდეა ვერ მოვიფიქრე',
  wrong_complexity: 'არასწორი სირთულე',
  wrong_algorithm: 'არასწორი ალგორითმი',
  implementation_bug: 'შეცდომა კოდში',
  indexing_error: 'ინდექსის შეცდომა',
  edge_case: 'კიდური შემთხვევა',
  integer_overflow: 'რიცხვის გადავსება (overflow)',
  misread_statement: 'პირობა არასწორად წავიკითხე',
  debugging: 'გამართვის სირთულე',
  mathematics: 'მათემატიკა',
  data_structure: 'მონაცემთა სტრუქტურის ვერგაგება',
  time_management: 'დროის მართვა',
  other: 'სხვა',
};

export const SEVERITIES = ['low', 'medium', 'high'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: 'დაბალი',
  medium: 'საშუალო',
  high: 'მაღალი',
};

export interface Mistake extends BaseRecord {
  date: DateKey;
  category: MistakeCategory;
  problemId: ID | null;
  contestId: ID | null;
  topicId: ID | null;
  /** What went wrong. */
  description: string;
  /** Why it happened. */
  cause: string;
  /** The correct reasoning. */
  correction: string;
  /** How it will be avoided next time. */
  prevention: string;
  severity: Severity;
  resolved: boolean;
  resolvedAt: number | null;
}

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */

export type ReportKind = 'weekly' | 'monthly';

export interface ReportSection {
  id: ID;
  heading: string;
  body: string;
  /** User-added sections can be renamed and removed; built-ins only reordered. */
  custom: boolean;
  order: number;
}

/**
 * A report stores the numbers *as they were computed* alongside the prose, so
 * reopening an old week shows what was true then even if records change later.
 * `refreshStats` recomputes on demand.
 */
export interface Report extends BaseRecord {
  kind: ReportKind;
  /** `2026-W34` for weekly, `2026-08` for monthly. */
  periodKey: string;
  title: string;
  sections: ReportSection[];
  stats: PeriodStats | null;
  statsGeneratedAt: number | null;
  freeform: string;
}

/* ------------------------------------------------------------------ */
/* Documents (notebook)                                                */
/* ------------------------------------------------------------------ */

export interface DocFolder extends BaseRecord {
  name: string;
  color: string;
  order: number;
}

export interface Doc extends BaseRecord {
  title: string;
  folderId: ID | null;
  /** TipTap HTML. */
  html: string;
  /** Flattened text, kept in sync on save, used for search and word count. */
  text: string;
  wordCount: number;
  pinned: boolean;
  tags: string[];
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export interface Settings extends BaseRecord {
  /** Always `settings` — singleton row. */
  id: 'settings';
  theme: 'dark' | 'light' | 'system';
  dailyStudyTargetMinutes: number;
  dailyProblemTarget: number;
  weeklyProblemTarget: number;
  /**
   * Always 1 (Monday). Weeks are ISO-8601 throughout — this field records
   * that assumption in the stored schema so a future release that offers other
   * week starts can migrate old data without guessing what it meant.
   */
  weekStartsOn: 1;
  displayName: string;
  onboardedAt: number | null;
  lastBackupAt: number | null;
  /** Warn when no export has happened for this many days. 0 disables. */
  backupReminderDays: number;
  autoStartProblemTimer: boolean;
  reduceMotion: boolean;
  seededVersion: number;
}

/* ------------------------------------------------------------------ */
/* Derived statistics (computed, but embedded in stored reports)       */
/* ------------------------------------------------------------------ */

export interface ResultBreakdown {
  attempted: number;
  solvedIndependently: number;
  solvedWithHint: number;
  solvedAfterEditorial: number;
  unsolved: number;
  retryLater: number;
  solvedTotal: number;
  /** Rates are fractions of `attempted` in 0..1, or null when nothing tracked. */
  independentRate: number | null;
  hintRate: number | null;
  editorialRate: number | null;
  unsolvedRate: number | null;
  solveRate: number | null;
}

export interface TopicUsage {
  topicId: ID;
  name: string;
  category: string;
  problems: number;
  solvedIndependently: number;
  seconds: number;
  mistakes: number;
}

export interface MistakeCount {
  category: MistakeCategory;
  label: string;
  count: number;
}

export interface DayBucket {
  date: DateKey;
  seconds: number;
  problems: number;
  solvedIndependently: number;
}

export interface PeriodStats {
  periodKey: string;
  kind: ReportKind | 'range';
  start: DateKey;
  end: DateKey;
  focusedSeconds: number;
  sessionCount: number;
  results: ResultBreakdown;
  averageSolveSeconds: number | null;
  averageDifficulty: number | null;
  contestsStarted: number;
  contestsFinished: number;
  contestProblemsSolved: number;
  topics: TopicUsage[];
  mostPracticedTopicId: ID | null;
  mistakes: MistakeCount[];
  mistakeTotal: number;
  unresolvedMistakes: number;
  days: DayBucket[];
  activeDays: number;
  revisionRemaining: number;
  upsolveRemaining: number;
  tasksPlanned: number;
  tasksCompleted: number;
  targetStudyMinutes: number;
  targetProblems: number;
}

/* ------------------------------------------------------------------ */
/* Backup envelope                                                     */
/* ------------------------------------------------------------------ */

export interface BackupFile {
  format: 'geoi-training-os-backup';
  version: number;
  exportedAt: string;
  appVersion: string;
  counts: Record<string, number>;
  data: {
    problems: Problem[];
    topics: Topic[];
    dailyGoals: DailyGoal[];
    sessions: StudySession[];
    timers: TimerRecord[];
    contests: Contest[];
    upsolve: UpsolveItem[];
    mistakes: Mistake[];
    reports: Report[];
    docs: Doc[];
    folders: DocFolder[];
    settings: Settings[];
  };
}
