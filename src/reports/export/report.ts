/**
 * Report → export formats.
 *
 * Report prose is plain text (a textarea, not a rich editor), so a light
 * convention is honoured on export: lines beginning with `-`/`*` become
 * bullets and `1.` lines become numbered items. Everything else is a
 * paragraph. This keeps writing frictionless while still producing a
 * well-structured Word document.
 */
import { MISTAKE_CATEGORY_LABELS, type PeriodStats, type Report, type Topic } from '@/domain/types';
import type { Insight } from '@/analytics/compare';
import { formatDuration, formatPercent } from '@/lib/time';
import { periodRange, periodTitle, sortedSections, statLines } from '../generate';
import type { Block } from './html';
import { blocksToPlainText } from './html';
import { blocksToMarkdown } from './markdown';
import type { DocxMeta } from './docx';

/** Turns a textarea body into blocks, honouring simple list conventions. */
export function textToBlocks(text: string): Block[] {
  const out: Block[] = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      const indent = (/^\s*/.exec(line)?.[0].length ?? 0) >= 2 ? 1 : 0;
      out.push({ type: 'listItem', ordered: false, level: indent, inlines: [{ text: bullet[1]! }], checked: null });
      continue;
    }
    const checkbox = /^\s*\[([ xX])\]\s+(.*)$/.exec(line);
    if (checkbox) {
      out.push({
        type: 'listItem',
        ordered: false,
        level: 0,
        inlines: [{ text: checkbox[2]! }],
        checked: checkbox[1]!.toLowerCase() === 'x',
      });
      continue;
    }
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ordered) {
      out.push({ type: 'listItem', ordered: true, level: 0, inlines: [{ text: ordered[1]! }], checked: null });
      continue;
    }
    out.push({ type: 'paragraph', inlines: line ? [{ text: line }] : [] });
  }
  return out;
}

function statsBlocks(stats: PeriodStats, topics: Topic[]): Block[] {
  const blocks: Block[] = [{ type: 'heading', level: 2, inlines: [{ text: 'სტატისტიკა' }] }];

  blocks.push({
    type: 'table',
    rows: [
      { cells: [{ inlines: [{ text: 'მაჩვენებელი' }], header: true }, { inlines: [{ text: 'მნიშვნელობა' }], header: true }] },
      ...statLines(stats, topics).map((line) => ({
        cells: [
          { inlines: [{ text: line.label }], header: false },
          { inlines: [{ text: line.hint ? `${line.value} (${line.hint})` : line.value }], header: false },
        ],
      })),
    ],
  });

  if (stats.mistakes.length) {
    blocks.push({ type: 'heading', level: 3, inlines: [{ text: 'შეცდომების კატეგორიები' }] });
    blocks.push({
      type: 'table',
      rows: [
        { cells: [{ inlines: [{ text: 'კატეგორია' }], header: true }, { inlines: [{ text: 'რაოდენობა' }], header: true }] },
        ...stats.mistakes.map((m) => ({
          cells: [
            { inlines: [{ text: MISTAKE_CATEGORY_LABELS[m.category] }], header: false },
            { inlines: [{ text: String(m.count) }], header: false },
          ],
        })),
      ],
    });
  }

  if (stats.topics.length) {
    blocks.push({ type: 'heading', level: 3, inlines: [{ text: 'აქტივობა თემების მიხედვით' }] });
    blocks.push({
      type: 'table',
      rows: [
        {
          cells: ['თემა', 'ამოცანები', 'დამოუკიდებლად', 'დამოუკიდებლობა', 'ფოკუსირებული დრო', 'შეცდომები'].map((h) => ({
            inlines: [{ text: h }],
            header: true,
          })),
        },
        ...stats.topics.map((t) => ({
          cells: [
            { inlines: [{ text: t.name }], header: false },
            { inlines: [{ text: String(t.problems) }], header: false },
            { inlines: [{ text: String(t.solvedIndependently) }], header: false },
            {
              inlines: [{ text: formatPercent(t.problems ? t.solvedIndependently / t.problems : null) }],
              header: false,
            },
            { inlines: [{ text: formatDuration(t.seconds) }], header: false },
            { inlines: [{ text: String(t.mistakes) }], header: false },
          ],
        })),
      ],
    });
  }

  return blocks;
}

export function reportToBlocks(report: Report, topics: Topic[], insights: Insight[] = []): Block[] {
  const blocks: Block[] = [];

  if (report.stats) blocks.push(...statsBlocks(report.stats, topics));

  if (insights.length) {
    blocks.push({ type: 'heading', level: 2, inlines: [{ text: 'დაკვირვებები' }] });
    for (const insight of insights) {
      blocks.push({
        type: 'listItem',
        ordered: false,
        level: 0,
        checked: null,
        inlines: [{ text: insight.text }],
      });
    }
  }

  for (const section of sortedSections(report)) {
    blocks.push({ type: 'heading', level: 2, inlines: [{ text: section.heading }] });
    const body = section.body.trim();
    blocks.push(...(body ? textToBlocks(body) : [{ type: 'paragraph', inlines: [{ text: '—', italic: true }] } as Block]));
  }

  if (report.freeform.trim()) {
    blocks.push({ type: 'heading', level: 2, inlines: [{ text: 'დამატებითი ჩანაწერები' }] });
    blocks.push(...textToBlocks(report.freeform.trim()));
  }

  return blocks;
}

export function reportDocxMeta(report: Report, displayName = ''): DocxMeta {
  const { start, end } = periodRange(report.kind, report.periodKey);
  const kindLabel = report.kind === 'weekly' ? 'კვირის ანგარიში' : 'თვის ანგარიში';
  return {
    title: report.title || periodTitle(report.kind, report.periodKey),
    subtitle: `${kindLabel} · ${start} → ${end}${displayName ? ` · ${displayName}` : ''}`,
    creator: displayName || 'GEOI Training OS',
  };
}

export function reportFileBase(report: Report): string {
  const prefix = report.kind === 'weekly' ? 'weekly-report' : 'monthly-report';
  return `${prefix}-${report.periodKey}`;
}

export function reportToMarkdownText(report: Report, topics: Topic[], insights: Insight[] = []): string {
  const meta = reportDocxMeta(report);
  const body = blocksToMarkdown(reportToBlocks(report, topics, insights));
  return `# ${meta.title}\n\n_${meta.subtitle}_\n\n${body}\n`;
}

export function reportToPlainText(report: Report, topics: Topic[], insights: Insight[] = []): string {
  const meta = reportDocxMeta(report);
  const body = blocksToPlainText(reportToBlocks(report, topics, insights));
  return `${meta.title}\n${meta.subtitle}\n${'='.repeat(Math.min(60, meta.title.length + 10))}\n\n${body}\n`;
}
