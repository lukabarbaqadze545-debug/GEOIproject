/**
 * Global search.
 *
 * A pure ranking function over already-loaded records — with a few hundred
 * problems and documents, scanning in memory is instantly fast and avoids
 * maintaining a second index that could drift out of sync with the data.
 *
 * Matching is AND across query terms (every term must appear somewhere) with
 * field weighting, so a title hit outranks a hit buried in notes.
 */
import {
  MISTAKE_CATEGORY_LABELS,
  type DailyGoal,
  type Doc,
  type Mistake,
  type Problem,
  type Report,
  type Topic,
} from '@/domain/types';
import { formatDateMedium } from './date';

export type SearchKind = 'problem' | 'topic' | 'mistake' | 'document' | 'report' | 'daily';

export interface SearchResult {
  id: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  snippet: string;
  score: number;
  route: string;
}

export interface SearchCorpus {
  problems: Problem[];
  topics: Topic[];
  mistakes: Mistake[];
  docs: Doc[];
  reports: Report[];
  dailyGoals: DailyGoal[];
}

interface Field {
  text: string;
  weight: number;
}

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

/** Extracts ~140 characters around the first match, for the result list. */
export function makeSnippet(text: string, terms: string[], length = 140): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (!flat) return '';
  const lower = flat.toLowerCase();
  let index = -1;
  for (const term of terms) {
    const found = lower.indexOf(term);
    if (found !== -1 && (index === -1 || found < index)) index = found;
  }
  if (index === -1) return flat.slice(0, length) + (flat.length > length ? '…' : '');

  const start = Math.max(0, index - Math.floor(length / 3));
  const end = Math.min(flat.length, start + length);
  return `${start > 0 ? '…' : ''}${flat.slice(start, end).trim()}${end < flat.length ? '…' : ''}`;
}

function scoreFields(fields: Field[], terms: string[]): number | null {
  let total = 0;
  for (const term of terms) {
    let termScore = 0;
    for (const field of fields) {
      const haystack = field.text.toLowerCase();
      if (!haystack) continue;
      const at = haystack.indexOf(term);
      if (at === -1) continue;
      // Whole-word and prefix matches are stronger signals than substrings.
      const wordBoundary = at === 0 || /[^\p{L}\p{N}]/u.test(haystack[at - 1] ?? ' ');
      termScore = Math.max(termScore, field.weight * (wordBoundary ? 2 : 1));
    }
    // Every term must appear somewhere, or this record is not a match.
    if (termScore === 0) return null;
    total += termScore;
  }
  return total;
}

export function searchAll(query: string, corpus: SearchCorpus, limit = 40): SearchResult[] {
  const terms = tokenize(query);
  if (!terms.length) return [];

  const results: SearchResult[] = [];
  const topicName = (id: string | null): string =>
    corpus.topics.find((t) => t.id === id)?.name ?? '';

  for (const p of corpus.problems) {
    const body = [p.notes, p.lesson, p.subtopic, p.tags.join(' ')].join(' ');
    const score = scoreFields(
      [
        { text: p.title, weight: 6 },
        { text: p.source, weight: 3 },
        { text: topicName(p.topicId), weight: 3 },
        { text: body, weight: 1 },
        { text: p.url, weight: 1 },
      ],
      terms,
    );
    if (score !== null) {
      results.push({
        id: p.id,
        kind: 'problem',
        title: p.title || 'უსათაურო ამოცანა',
        subtitle: [p.source, topicName(p.topicId), formatDateMedium(p.dateAttempted)]
          .filter(Boolean)
          .join(' · '),
        snippet: makeSnippet(body, terms),
        score,
        route: `/problems?focus=${p.id}`,
      });
    }
  }

  for (const t of corpus.topics) {
    const score = scoreFields(
      [
        { text: t.name, weight: 6 },
        { text: t.category, weight: 3 },
        { text: t.notes, weight: 1 },
        { text: t.resources.join(' '), weight: 1 },
      ],
      terms,
    );
    if (score !== null) {
      results.push({
        id: t.id,
        kind: 'topic',
        title: t.name,
        subtitle: t.category,
        snippet: makeSnippet(t.notes, terms),
        score,
        route: `/topics?focus=${t.id}`,
      });
    }
  }

  for (const m of corpus.mistakes) {
    const body = [m.description, m.cause, m.correction, m.prevention].join(' ');
    const score = scoreFields(
      [
        { text: m.description, weight: 5 },
        { text: MISTAKE_CATEGORY_LABELS[m.category], weight: 4 },
        { text: topicName(m.topicId), weight: 3 },
        { text: body, weight: 1 },
      ],
      terms,
    );
    if (score !== null) {
      results.push({
        id: m.id,
        kind: 'mistake',
        title: m.description || MISTAKE_CATEGORY_LABELS[m.category],
        subtitle: `${MISTAKE_CATEGORY_LABELS[m.category]} · ${formatDateMedium(m.date)}`,
        snippet: makeSnippet(body, terms),
        score,
        route: `/mistakes?focus=${m.id}`,
      });
    }
  }

  for (const d of corpus.docs) {
    const score = scoreFields(
      [
        { text: d.title, weight: 6 },
        { text: d.tags.join(' '), weight: 3 },
        { text: d.text, weight: 1 },
      ],
      terms,
    );
    if (score !== null) {
      results.push({
        id: d.id,
        kind: 'document',
        title: d.title,
        subtitle: `${d.wordCount} words`,
        snippet: makeSnippet(d.text, terms),
        score,
        route: `/notebook/${d.id}`,
      });
    }
  }

  for (const r of corpus.reports) {
    const body = [...r.sections.map((s) => `${s.heading} ${s.body}`), r.freeform].join(' ');
    const score = scoreFields(
      [
        { text: r.title, weight: 5 },
        { text: r.periodKey, weight: 4 },
        { text: body, weight: 1 },
      ],
      terms,
    );
    if (score !== null) {
      results.push({
        id: r.id,
        kind: 'report',
        title: r.title || r.periodKey,
        subtitle: r.kind === 'weekly' ? 'კვირის ანგარიში' : 'თვის ანგარიში',
        snippet: makeSnippet(body, terms),
        score,
        route: r.kind === 'weekly' ? `/reports/weekly/${r.periodKey}` : `/reports/monthly/${r.periodKey}`,
      });
    }
  }

  for (const g of corpus.dailyGoals) {
    const reflection = Object.values(g.reflection).join(' ');
    const body = [g.goal, g.notes, reflection, g.tasks.map((t) => t.text).join(' ')].join(' ');
    const score = scoreFields(
      [
        { text: g.title, weight: 5 },
        { text: g.date, weight: 4 },
        { text: body, weight: 1 },
      ],
      terms,
    );
    if (score !== null) {
      results.push({
        id: g.id,
        kind: 'daily',
        title: g.title || formatDateMedium(g.date),
        subtitle: `Daily plan · ${formatDateMedium(g.date)}`,
        snippet: makeSnippet(body, terms),
        score,
        route: `/daily/${g.date}`,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}

export const SEARCH_KIND_LABELS: Record<SearchKind, string> = {
  problem: 'ამოცანა',
  topic: 'თემა',
  mistake: 'შეცდომა',
  document: 'დოკუმენტი',
  report: 'ანგარიში',
  daily: 'დღის გეგმა',
};
