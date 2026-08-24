/**
 * Report construction.
 *
 * A report is prose *plus* a frozen statistics snapshot. Numbers are computed
 * from records and stored on the report, so opening last month later shows the
 * month as it was reported, not as it looks after old entries get edited. The
 * user can always refresh the snapshot explicitly.
 */
import {
  MISTAKE_CATEGORY_LABELS,
  type DateKey,
  type PeriodStats,
  type Report,
  type ReportKind,
  type ReportSection,
  type Topic,
} from '@/domain/types';
import { makeReport, makeSection } from '@/domain/factories';
import { computePeriodStats, type PeriodInput } from '@/analytics/stats';
import { buildInsights, type Insight } from '@/analytics/compare';
import { formatDuration, formatPercent } from '@/lib/time';
import { formatMonthLong, formatWeekLabel, monthRange, weekRange } from '@/lib/date';
import { defaultSections } from './sections';

export function periodRange(kind: ReportKind, periodKey: string): { start: DateKey; end: DateKey } {
  return kind === 'weekly' ? weekRange(periodKey) : monthRange(periodKey);
}

export function periodTitle(kind: ReportKind, periodKey: string): string {
  return kind === 'weekly'
    ? `${periodKey.split('-W')[1]}-ე კვირა · ${formatWeekLabel(periodKey)}`
    : formatMonthLong(periodKey);
}

/** Everything the statistics engine needs, gathered once by the caller. */
export interface ReportSourceData {
  problems: PeriodInput['problems'];
  sessions: PeriodInput['sessions'];
  mistakes: PeriodInput['mistakes'];
  contests: PeriodInput['contests'];
  dailyGoals: PeriodInput['dailyGoals'];
  topics: Topic[];
  upsolve: PeriodInput['upsolve'];
}

export function computeReportStats(
  kind: ReportKind,
  periodKey: string,
  data: ReportSourceData,
): PeriodStats {
  const { start, end } = periodRange(kind, periodKey);
  return computePeriodStats({ periodKey, kind, start, end, ...data });
}

/** Creates a fresh report shell with built-in sections and a stats snapshot. */
export function generateReport(kind: ReportKind, periodKey: string, data: ReportSourceData): Report {
  const stats = computeReportStats(kind, periodKey, data);
  const sections: ReportSection[] = defaultSections(kind).map((heading, i) =>
    makeSection(heading, i * 10, false),
  );
  return makeReport(kind, periodKey, {
    title: periodTitle(kind, periodKey),
    sections,
    stats,
    statsGeneratedAt: Date.now(),
  });
}

/** Recomputes the snapshot on an existing report, leaving all prose intact. */
export function refreshReportStats(report: Report, data: ReportSourceData): Report {
  return {
    ...report,
    stats: computeReportStats(report.kind, report.periodKey, data),
    statsGeneratedAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/**
 * Adds any built-in section missing from an existing report (e.g. after an app
 * update introduces a new prompt) without touching what is already written.
 */
export function ensureBuiltInSections(report: Report): Report {
  const present = new Set(report.sections.map((s) => s.heading));
  const missing = defaultSections(report.kind).filter((h) => !present.has(h));
  if (!missing.length) return report;
  const maxOrder = report.sections.reduce((m, s) => Math.max(m, s.order), 0);
  return {
    ...report,
    sections: [
      ...report.sections,
      ...missing.map((h, i) => makeSection(h, maxOrder + (i + 1) * 10, false)),
    ],
  };
}

export function sortedSections(report: Report): ReportSection[] {
  return [...report.sections].sort((a, b) => a.order - b.order);
}

/** True when the user has actually written something into the report. */
export function hasWrittenContent(report: Report): boolean {
  return report.sections.some((s) => s.body.trim().length > 0) || report.freeform.trim().length > 0;
}

/* ------------------------------------------------------------------ */
/* Human-readable rendering of the statistics block                    */
/* ------------------------------------------------------------------ */

export interface StatLine {
  label: string;
  value: string;
  hint?: string;
}

/** The auto-filled numbers, in the order they appear at the top of a report. */
export function statLines(stats: PeriodStats, topics: Topic[]): StatLine[] {
  const r = stats.results;
  const topicName = (id: string | null): string => topics.find((t) => t.id === id)?.name ?? '—';
  return [
    {
      label: 'ფოკუსირებული სასწავლო დრო',
      value: formatDuration(stats.focusedSeconds),
      hint: `${stats.sessionCount} session${stats.sessionCount === 1 ? '' : 's'}`,
    },
    { label: 'აქტიური დღეები', value: `${stats.activeDays} / ${stats.days.length}` },
    { label: 'ნაცადი ამოცანები', value: String(r.attempted) },
    {
      label: 'დამოუკიდებლად ამოხსნილი',
      value: String(r.solvedIndependently),
      hint: formatPercent(r.independentRate),
    },
    { label: 'მინიშნებით ამოხსნილი', value: String(r.solvedWithHint), hint: formatPercent(r.hintRate) },
    {
      label: 'განხილვის შემდეგ ამოხსნილი',
      value: String(r.solvedAfterEditorial),
      hint: formatPercent(r.editorialRate),
    },
    {
      label: 'ამოუხსნელი / მოგვიანებით',
      value: String(r.unsolved + r.retryLater),
      hint: formatPercent(r.unsolvedRate),
    },
    {
      label: 'საშუალო დრო ერთ ამოხსნილ ამოცანაზე',
      value: stats.averageSolveSeconds === null ? '—' : formatDuration(stats.averageSolveSeconds),
    },
    {
      label: 'ტურნირები',
      value: `${stats.contestsFinished} finished`,
      hint: `${stats.contestsStarted} started`,
    },
    { label: 'შესწავლილი თემები', value: String(stats.topics.length) },
    { label: 'ყველაზე ნავარჯიშები თემა', value: topicName(stats.mostPracticedTopicId) },
    {
      label: 'ჩაწერილი შეცდომები',
      value: String(stats.mistakeTotal),
      hint: `${stats.unresolvedMistakes} unresolved`,
    },
    { label: 'შესრულებული დავალებები', value: `${stats.tasksCompleted} / ${stats.tasksPlanned}` },
    { label: 'გასამეორებელი', value: String(stats.revisionRemaining) },
    { label: 'დასამუშავებელი ამოცანები', value: String(stats.upsolveRemaining) },
  ];
}

/** Markdown for the stats block — reused by the Markdown and text exporters. */
export function statsToMarkdown(stats: PeriodStats, topics: Topic[]): string {
  const lines = statLines(stats, topics)
    .map((l) => `- **${l.label}:** ${l.value}${l.hint ? ` (${l.hint})` : ''}`)
    .join('\n');

  const mistakes = stats.mistakes.length
    ? `\n\n**Mistake categories**\n\n${stats.mistakes
        .map((m) => `- ${MISTAKE_CATEGORY_LABELS[m.category]} — ${m.count}`)
        .join('\n')}`
    : '';

  const topicRows = stats.topics.length
    ? `\n\n**Topic activity**\n\n| Topic | Problems | Solved alone | Focused time | Mistakes |\n| --- | --- | --- | --- | --- |\n${stats.topics
        .map(
          (t) =>
            `| ${t.name} | ${t.problems} | ${t.solvedIndependently} | ${formatDuration(t.seconds)} | ${t.mistakes} |`,
        )
        .join('\n')}`
    : '';

  return `${lines}${mistakes}${topicRows}`;
}

export function reportToMarkdown(report: Report, topics: Topic[], insights: Insight[] = []): string {
  const parts: string[] = [`# ${report.title || periodTitle(report.kind, report.periodKey)}`];
  const { start, end } = periodRange(report.kind, report.periodKey);
  parts.push(`_${start} → ${end}_`);

  if (report.stats) parts.push('## Statistics', statsToMarkdown(report.stats, topics));
  if (insights.length) parts.push('## Observations', insights.map((i) => `- ${i.text}`).join('\n'));

  for (const section of sortedSections(report)) {
    parts.push(`## ${section.heading}`, section.body.trim() || '_(not written)_');
  }
  if (report.freeform.trim()) parts.push('## Additional notes', report.freeform.trim());

  return parts.join('\n\n');
}

/** Convenience wrapper so screens do not need to import two modules. */
export function reportInsights(
  report: Report,
  previous: PeriodStats | null,
  topics: Topic[],
): Insight[] {
  if (!report.stats) return [];
  return buildInsights(report.stats, previous, topics, report.kind === 'weekly' ? 'week' : 'month');
}
