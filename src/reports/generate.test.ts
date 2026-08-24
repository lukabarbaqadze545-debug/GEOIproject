import { describe, expect, it } from 'vitest';
import {
  ensureBuiltInSections,
  generateReport,
  hasWrittenContent,
  periodRange,
  periodTitle,
  refreshReportStats,
  reportToMarkdown,
  sortedSections,
  statLines,
} from './generate';
import { MONTHLY_SECTIONS, WEEKLY_SECTIONS } from './sections';
import { reportToBlocks, reportToMarkdownText, reportToPlainText, textToBlocks } from './export/report';
import { contest, mistake, problem, session, topic } from '@/test/factories';
import type { ReportSourceData } from './generate';

const TOPICS = [topic('Loops', 't1'), topic('Vector', 't2')];

const DATA: ReportSourceData = {
  topics: TOPICS,
  problems: [
    problem('2026-08-17', 'solved_independently', { topicId: 't1', timeSpentSeconds: 600, title: 'Watermelon' }),
    problem('2026-08-18', 'solved_independently', { topicId: 't1', timeSpentSeconds: 1200 }),
    problem('2026-08-19', 'solved_with_hint', { topicId: 't2', timeSpentSeconds: 1800 }),
    problem('2026-08-20', 'solved_after_editorial', { topicId: 't2' }),
    problem('2026-08-21', 'unsolved', { topicId: 't2', needsRevision: true }),
    problem('2026-09-05', 'solved_independently'),
  ],
  sessions: [
    session('2026-08-17', 3600, { topicId: 't1' }),
    session('2026-08-18', 5400, { topicId: 't1' }),
    session('2026-08-19', 1800, { topicId: 't2' }),
  ],
  mistakes: [
    mistake('2026-08-18', 'implementation_bug', { topicId: 't1' }),
    mistake('2026-08-19', 'implementation_bug', { topicId: 't2' }),
    mistake('2026-08-20', 'edge_case', { topicId: 't2' }),
  ],
  contests: [contest('2026-08-22', { status: 'finished', name: 'Week 1 practice' })],
  dailyGoals: [],
  upsolve: [],
};

describe('period helpers', () => {
  it('resolves weekly and monthly ranges', () => {
    expect(periodRange('weekly', '2026-W34')).toEqual({ start: '2026-08-17', end: '2026-08-23' });
    expect(periodRange('monthly', '2026-08')).toEqual({ start: '2026-08-01', end: '2026-08-31' });
  });

  it('titles periods readably', () => {
    expect(periodTitle('weekly', '2026-W34')).toContain('34-ე კვირა');
    expect(periodTitle('monthly', '2026-08')).toBe('აგვისტო 2026');
  });
});

describe('generateReport', () => {
  it('creates every built-in weekly section, in order, empty', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    expect(report.sections.map((s) => s.heading)).toEqual(WEEKLY_SECTIONS);
    expect(report.sections.every((s) => s.body === '' && !s.custom)).toBe(true);
    expect(sortedSections(report).map((s) => s.heading)).toEqual(WEEKLY_SECTIONS);
  });

  it('creates the monthly section set for monthly reports', () => {
    const report = generateReport('monthly', '2026-08', DATA);
    expect(report.sections.map((s) => s.heading)).toEqual(MONTHLY_SECTIONS);
  });

  it('pre-fills statistics scoped to the period', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    const stats = report.stats!;
    // The September problem is outside the week.
    expect(stats.results.attempted).toBe(5);
    expect(stats.results.solvedIndependently).toBe(2);
    expect(stats.results.solvedWithHint).toBe(1);
    expect(stats.results.solvedAfterEditorial).toBe(1);
    expect(stats.focusedSeconds).toBe(10_800);
    expect(stats.contestsFinished).toBe(1);
    expect(stats.mistakes[0]).toMatchObject({ category: 'implementation_bug', count: 2 });
    expect(stats.mostPracticedTopicId).toBe('t2');
    expect(stats.revisionRemaining).toBe(1);
  });

  it('aggregates the month independently of the week', () => {
    const report = generateReport('monthly', '2026-08', DATA);
    expect(report.stats!.results.attempted).toBe(5);
    expect(report.stats!.days).toHaveLength(31);
  });

  it('stamps when the snapshot was taken', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    expect(report.statsGeneratedAt).toBeGreaterThan(0);
  });
});

describe('refreshReportStats', () => {
  it('recomputes numbers without touching written prose', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    const written = {
      ...report,
      sections: report.sections.map((s) =>
        s.heading === 'რა ვისწავლე' ? { ...s, body: 'Vectors finally clicked.' } : s,
      ),
      freeform: 'Extra thoughts.',
    };

    const refreshed = refreshReportStats(written, {
      ...DATA,
      problems: [...DATA.problems, problem('2026-08-21', 'solved_independently')],
    });

    expect(refreshed.stats!.results.attempted).toBe(6);
    expect(refreshed.sections.find((s) => s.heading === 'რა ვისწავლე')!.body).toBe('Vectors finally clicked.');
    expect(refreshed.freeform).toBe('Extra thoughts.');
  });
});

describe('ensureBuiltInSections', () => {
  it('adds sections introduced by a later app version and keeps custom ones', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    const stripped = {
      ...report,
      sections: [
        { id: 'c1', heading: 'My own section', body: 'mine', custom: true, order: 5 },
        ...report.sections.filter((s) => s.heading === 'What I learned'),
      ],
    };

    const restored = ensureBuiltInSections(stripped);
    for (const heading of WEEKLY_SECTIONS) {
      expect(restored.sections.some((s) => s.heading === heading)).toBe(true);
    }
    expect(restored.sections.find((s) => s.custom)?.body).toBe('mine');
  });

  it('is a no-op when nothing is missing', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    expect(ensureBuiltInSections(report)).toBe(report);
  });
});

describe('hasWrittenContent', () => {
  it('distinguishes an untouched report from a written one', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    expect(hasWrittenContent(report)).toBe(false);
    expect(
      hasWrittenContent({
        ...report,
        sections: report.sections.map((s, i) => (i === 0 ? { ...s, body: 'x' } : s)),
      }),
    ).toBe(true);
    expect(hasWrittenContent({ ...report, freeform: 'notes' })).toBe(true);
  });
});

describe('statLines', () => {
  it('labels every prefilled statistic the report asks for', () => {
    const report = generateReport('weekly', '2026-W34', DATA);
    const labels = statLines(report.stats!, TOPICS).map((l) => l.label);
    for (const expected of [
      'ფოკუსირებული სასწავლო დრო',
      'ნაცადი ამოცანები',
      'დამოუკიდებლად ამოხსნილი',
      'მინიშნებით ამოხსნილი',
      'განხილვის შემდეგ ამოხსნილი',
      'ამოუხსნელი / მოგვიანებით',
      'ტურნირები',
      'შესწავლილი თემები',
      'ყველაზე ნავარჯიშები თემა',
      'საშუალო დრო ერთ ამოხსნილ ამოცანაზე',
    ]) {
      expect(labels).toContain(expected);
    }
  });

  it('shows an em dash rather than a fake zero for unknown averages', () => {
    const empty = generateReport('weekly', '2026-W40', { ...DATA, problems: [], sessions: [], mistakes: [], contests: [] });
    const avg = statLines(empty.stats!, TOPICS).find((l) => l.label === 'საშუალო დრო ერთ ამოხსნილ ამოცანაზე');
    expect(avg!.value).toBe('—');
  });
});

describe('report exports', () => {
  const report = {
    ...generateReport('weekly', '2026-W34', DATA),
    sections: generateReport('weekly', '2026-W34', DATA).sections.map((s) =>
      s.heading === 'რა ვისწავლე' ? { ...s, body: '- vectors\n- sorting' } : s,
    ),
    freeform: 'Keep going.',
  };

  it('renders markdown with statistics and sections', () => {
    const md = reportToMarkdown(report, TOPICS);
    expect(md).toContain('# 34-ე კვირა');
    expect(md).toContain('**ნაცადი ამოცანები:** 5');
    expect(md).toContain('## რა ვისწავლე');
    expect(md).toContain('## მიზნები შემდეგი კვირისთვის');
  });

  it('renders markdown through the block pipeline too', () => {
    const md = reportToMarkdownText(report, TOPICS);
    expect(md).toContain('## სტატისტიკა');
    expect(md).toContain('| მაჩვენებელი | მნიშვნელობა |');
    expect(md).toContain('- vectors');
  });

  it('renders plain text', () => {
    const text = reportToPlainText(report, TOPICS);
    expect(text).toContain('34-ე კვირა');
    expect(text).toContain('• vectors');
  });

  it('builds blocks including a statistics table and every section heading', () => {
    const blocks = reportToBlocks(report, TOPICS);
    expect(blocks.some((b) => b.type === 'table')).toBe(true);
    const headings = blocks.filter((b) => b.type === 'heading').map((b) => (b.type === 'heading' ? b.inlines[0]?.text : ''));
    expect(headings).toContain('სტატისტიკა');
    expect(headings).toContain('რა ვისწავლე');
    expect(headings).toContain('დამატებითი ჩანაწერები');
  });
});

describe('textToBlocks', () => {
  it('turns dash lines into bullets', () => {
    const blocks = textToBlocks('- one\n- two');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({ type: 'listItem', ordered: false, checked: null });
  });

  it('turns numbered lines into ordered items', () => {
    expect(textToBlocks('1. first')[0]).toMatchObject({ type: 'listItem', ordered: true });
  });

  it('recognises checkbox syntax', () => {
    expect(textToBlocks('[x] done')[0]).toMatchObject({ checked: true });
    expect(textToBlocks('[ ] todo')[0]).toMatchObject({ checked: false });
  });

  it('keeps plain lines as paragraphs', () => {
    expect(textToBlocks('just a line')[0]).toMatchObject({ type: 'paragraph' });
  });
});
