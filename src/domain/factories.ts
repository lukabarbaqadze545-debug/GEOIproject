/**
 * Constructors for domain records. Every field gets an explicit default so a
 * record written by an old build never has `undefined` holes when read by a new
 * one, and so tests can build fixtures with a single override object.
 */
import { createId, nowStamp } from '@/lib/id';
import { todayKey } from '@/lib/date';
import {
  EMPTY_REFLECTION,
  type Contest,
  type ContestProblem,
  type DailyGoal,
  type DailyTask,
  type DateKey,
  type Doc,
  type DocFolder,
  type Mistake,
  type Problem,
  type Report,
  type ReportKind,
  type ReportSection,
  type Settings,
  type StudySession,
  type TimerRecord,
  type Topic,
  type UpsolveItem,
} from './types';

export function makeProblem(patch: Partial<Problem> = {}): Problem {
  return {
    id: createId('prb'),
    ...nowStamp(),
    title: '',
    source: '',
    url: '',
    topicId: null,
    subtopic: '',
    difficulty: 'easy',
    rating: null,
    dateAttempted: todayKey(),
    result: 'unsolved',
    timeSpentSeconds: 0,
    attempts: 1,
    wrongAnswers: 0,
    timeLimitExceeded: 0,
    implementationMistakes: 0,
    lesson: '',
    notes: '',
    needsRevision: false,
    revisionDoneAt: null,
    tags: [],
    contestId: null,
    ...patch,
  };
}

export function makeTopic(patch: Partial<Topic> = {}): Topic {
  return {
    id: createId('top'),
    ...nowStamp(),
    name: '',
    category: 'ზოგადი',
    status: 'not_started',
    order: 0,
    notes: '',
    lastPracticedAt: null,
    resources: [],
    ...patch,
  };
}

export function makeTask(patch: Partial<DailyTask> = {}): DailyTask {
  return {
    id: createId('tsk'),
    text: '',
    done: false,
    estimatedMinutes: 0,
    priority: 'normal',
    topicId: null,
    completedAt: null,
    ...patch,
  };
}

export function makeDailyGoal(date: DateKey, patch: Partial<DailyGoal> = {}): DailyGoal {
  return {
    id: createId('day'),
    ...nowStamp(),
    date,
    title: '',
    goal: '',
    topicIds: [],
    tasks: [],
    targetStudyMinutes: 120,
    targetProblems: 4,
    notes: '',
    priority: 'normal',
    estimatedMinutes: 0,
    reflection: { ...EMPTY_REFLECTION },
    closedAt: null,
    ...patch,
  };
}

export function makeSession(patch: Partial<StudySession> = {}): StudySession {
  const started = patch.startedAt ?? Date.now();
  const seconds = patch.seconds ?? 0;
  return {
    id: createId('ses'),
    ...nowStamp(),
    date: todayKey(),
    kind: 'study',
    startedAt: started,
    endedAt: patch.endedAt ?? started + seconds * 1000,
    seconds,
    topicId: null,
    problemId: null,
    contestId: null,
    label: '',
    note: '',
    manual: false,
    ...patch,
  };
}

export function makeTimer(patch: Partial<TimerRecord> = {}): TimerRecord {
  return {
    id: createId('tmr'),
    ...nowStamp(),
    kind: 'study',
    label: '',
    running: false,
    lastStartedAt: null,
    accumulatedSeconds: 0,
    topicId: null,
    problemId: null,
    contestId: null,
    startedDate: todayKey(),
    firstStartedAt: null,
    ...patch,
  };
}

export function makeContestProblem(label: string, patch: Partial<ContestProblem> = {}): ContestProblem {
  return {
    id: createId('cpr'),
    label,
    title: '',
    url: '',
    topicId: null,
    status: 'not_attempted',
    seconds: 0,
    attempts: 0,
    points: null,
    maxPoints: null,
    notes: '',
    upsolvedProblemId: null,
    ...patch,
  };
}

export function makeContest(patch: Partial<Contest> = {}): Contest {
  return {
    id: createId('cnt'),
    ...nowStamp(),
    name: '',
    source: '',
    date: todayKey(),
    durationMinutes: 120,
    status: 'planned',
    startedAt: null,
    endedAt: null,
    elapsedSeconds: 0,
    problems: [],
    score: null,
    maxScore: null,
    notes: '',
    review: '',
    ...patch,
  };
}

export function makeUpsolveItem(patch: Partial<UpsolveItem> = {}): UpsolveItem {
  return {
    id: createId('ups'),
    ...nowStamp(),
    contestId: null,
    contestName: '',
    problemLabel: '',
    title: '',
    url: '',
    topicId: null,
    reason: '',
    done: false,
    doneAt: null,
    problemId: null,
    ...patch,
  };
}

export function makeMistake(patch: Partial<Mistake> = {}): Mistake {
  return {
    id: createId('mis'),
    ...nowStamp(),
    date: todayKey(),
    category: 'other',
    problemId: null,
    contestId: null,
    topicId: null,
    description: '',
    cause: '',
    correction: '',
    prevention: '',
    severity: 'medium',
    resolved: false,
    resolvedAt: null,
    ...patch,
  };
}

export function makeSection(heading: string, order: number, custom = false, body = ''): ReportSection {
  return { id: createId('sec'), heading, body, custom, order };
}

export function makeReport(kind: ReportKind, periodKey: string, patch: Partial<Report> = {}): Report {
  return {
    id: createId('rep'),
    ...nowStamp(),
    kind,
    periodKey,
    title: '',
    sections: [],
    stats: null,
    statsGeneratedAt: null,
    freeform: '',
    ...patch,
  };
}

export function makeDoc(patch: Partial<Doc> = {}): Doc {
  return {
    id: createId('doc'),
    ...nowStamp(),
    title: 'უსათაურო დოკუმენტი',
    folderId: null,
    html: '<p></p>',
    text: '',
    wordCount: 0,
    pinned: false,
    tags: [],
    ...patch,
  };
}

export function makeFolder(patch: Partial<DocFolder> = {}): DocFolder {
  return {
    id: createId('fld'),
    ...nowStamp(),
    name: 'ახალი საქაღალდე',
    color: 'teal',
    order: 0,
    ...patch,
  };
}

export function makeSettings(patch: Partial<Settings> = {}): Settings {
  return {
    id: 'settings',
    ...nowStamp(),
    theme: 'dark',
    dailyStudyTargetMinutes: 120,
    dailyProblemTarget: 4,
    weeklyProblemTarget: 20,
    weekStartsOn: 1,
    displayName: '',
    onboardedAt: null,
    lastBackupAt: null,
    backupReminderDays: 14,
    autoStartProblemTimer: true,
    reduceMotion: false,
    seededVersion: 0,
    ...patch,
  };
}
