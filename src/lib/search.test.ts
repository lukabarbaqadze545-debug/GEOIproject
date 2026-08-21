import { describe, expect, it } from 'vitest';
import { makeDoc, makeMistake, makeProblem, makeReport, makeTopic } from '@/domain/factories';
import { makeSnippet, searchAll, tokenize, type SearchCorpus } from './search';

const CORPUS: SearchCorpus = {
  topics: [makeTopic({ id: 't1', name: 'Binary search', notes: 'lower_bound and upper_bound' })],
  problems: [
    makeProblem({ id: 'p1', title: 'Guess the number', source: 'Codeforces', topicId: 't1', notes: 'classic binary search on the answer' }),
    makeProblem({ id: 'p2', title: 'Watermelon', source: 'Codeforces', notes: 'parity check' }),
  ],
  mistakes: [
    makeMistake({ id: 'm1', category: 'edge_case', description: 'Forgot the empty array case', cause: 'rushed the implementation' }),
  ],
  docs: [makeDoc({ id: 'd1', title: 'Binary search notes', text: 'Always use the half-open interval convention.' })],
  reports: [makeReport('weekly', '2026-W34', { id: 'r1', title: 'Week 34', sections: [{ id: 's', heading: 'What I learned', body: 'binary search finally clicked', custom: false, order: 0 }] })],
  dailyGoals: [],
};

describe('tokenize', () => {
  it('splits and lowercases', () => {
    expect(tokenize('  Binary   SEARCH ')).toEqual(['binary', 'search']);
    expect(tokenize('')).toEqual([]);
  });
});

describe('searchAll', () => {
  it('returns nothing for an empty query', () => {
    expect(searchAll('', CORPUS)).toEqual([]);
    expect(searchAll('   ', CORPUS)).toEqual([]);
  });

  it('finds matches across every record type', () => {
    const kinds = new Set(searchAll('binary', CORPUS).map((r) => r.kind));
    expect(kinds).toContain('topic');
    expect(kinds).toContain('problem');
    expect(kinds).toContain('document');
    expect(kinds).toContain('report');
  });

  it('requires every term to match (AND semantics)', () => {
    expect(searchAll('binary watermelon', CORPUS)).toEqual([]);
    expect(searchAll('binary search', CORPUS).length).toBeGreaterThan(0);
  });

  it('ranks title matches above body matches', () => {
    const results = searchAll('binary search', CORPUS);
    const topicIndex = results.findIndex((r) => r.kind === 'topic');
    const reportIndex = results.findIndex((r) => r.kind === 'report');
    expect(topicIndex).toBeLessThan(reportIndex);
  });

  it('is case-insensitive', () => {
    expect(searchAll('WATERMELON', CORPUS).map((r) => r.id)).toContain('p2');
  });

  it('searches mistake descriptions and category labels', () => {
    expect(searchAll('edge case', CORPUS).map((r) => r.id)).toContain('m1');
    expect(searchAll('empty array', CORPUS).map((r) => r.id)).toContain('m1');
  });

  it('gives every result a working route', () => {
    for (const result of searchAll('binary', CORPUS)) {
      expect(result.route.startsWith('/')).toBe(true);
    }
  });

  it('respects the result limit', () => {
    expect(searchAll('binary', CORPUS, 1)).toHaveLength(1);
  });
});

describe('makeSnippet', () => {
  it('centres the snippet on the first match', () => {
    const text = `${'padding '.repeat(30)}needle ${'tail '.repeat(30)}`;
    const snippet = makeSnippet(text, ['needle']);
    expect(snippet).toContain('needle');
    expect(snippet.length).toBeLessThanOrEqual(150);
    expect(snippet.startsWith('…')).toBe(true);
  });

  it('handles missing matches and empty text', () => {
    expect(makeSnippet('', ['x'])).toBe('');
    expect(makeSnippet('short text', ['zzz'])).toBe('short text');
  });
});
