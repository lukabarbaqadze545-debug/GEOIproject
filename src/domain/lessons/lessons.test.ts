/**
 * Lesson content and lookup tests.
 *
 * Two things matter here. First, the join: lessons are matched to *user-owned*
 * topic records by name, so a rename, a different capitalisation or a stray
 * slash must not silently drop the lesson. Second, completeness: every topic in
 * the shipped curriculum should actually have content, and each lesson should
 * carry all the sections the UI expects.
 */
import { describe, expect, it } from 'vitest';
import { SEED_TOPICS } from '@/domain/curriculum';
import { makeTopic } from '@/domain/factories';
import { LESSONS, hasLesson, lessonForName, lessonForTopic, normaliseTopicName } from './index';

describe('topic name normalisation', () => {
  it('folds case, punctuation and spacing to one key', () => {
    expect(normaliseTopicName('Input / output')).toBe('input output');
    expect(normaliseTopicName('INPUT/OUTPUT')).toBe('input output');
    expect(normaliseTopicName('  input   output  ')).toBe('input output');
  });

  it('keeps characters that carry meaning in a language name', () => {
    expect(normaliseTopicName('C++')).toBe('c++');
  });

  it('preserves Georgian letters', () => {
    // Regression: a Latin-only character class folded every Georgian name to
    // the empty string, so every topic resolved to the same lesson.
    expect(normaliseTopicName('ციკლები')).toBe('ციკლები');
    expect(normaliseTopicName('შეყვანა / გამოტანა')).toBe('შეყვანა გამოტანა');
    expect(normaliseTopicName('ძირითადი სინტაქსი')).not.toBe('');
  });
});

describe('lesson lookup', () => {
  it('finds a lesson for every seeded curriculum topic', () => {
    const missing = SEED_TOPICS.filter((t) => !lessonForName(t.name)).map((t) => t.name);
    expect(missing).toEqual([]);
  });

  it('matches a stored Topic record', () => {
    const topic = makeTopic({ name: 'ციკლები', category: 'C++' });
    expect(lessonForTopic(topic)?.slug).toBe('loops');
    expect(hasLesson(topic)).toBe(true);
  });

  it('survives a differently written topic name', () => {
    expect(lessonForName('ციკლები')?.slug).toBe('loops');
    expect(lessonForName('სრული გადარჩევა (Brute Force)')?.slug).toBe('brute-force');
  });

  it('still resolves English names stored before the translation', () => {
    // Databases seeded by the pre-Georgian release keep English topic names.
    expect(lessonForName('Loops')?.slug).toBe('loops');
    expect(lessonForName('LOOPS')?.slug).toBe('loops');
    expect(lessonForName('Input / output')?.slug).toBe('input-output');
    expect(lessonForName('Brute force / complete search')?.slug).toBe('brute-force');
  });

  it('returns undefined for a topic the user invented', () => {
    // The supported empty state, not an error.
    expect(lessonForName('სეგმენტების ხე ზარმაცი განახლებით')).toBeUndefined();
    expect(hasLesson(makeTopic({ name: 'ჩემი საკუთარი თემა' }))).toBe(false);
  });

  it('never maps one key to two different lessons', () => {
    // A slug that normalises onto its own alias is fine; two *lessons* claiming
    // the same key is not — the loser would become unreachable.
    const owner = new Map<string, string>();
    const collisions: string[] = [];

    for (const lesson of LESSONS) {
      for (const key of [lesson.slug, ...lesson.aliases].map(normaliseTopicName)) {
        const existing = owner.get(key);
        if (existing && existing !== lesson.slug) collisions.push(`${key}: ${existing} vs ${lesson.slug}`);
        owner.set(key, lesson.slug);
      }
    }

    expect(collisions).toEqual([]);
  });

  it('gives every lesson a unique slug', () => {
    const slugs = LESSONS.map((l) => l.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe('lesson content completeness', () => {
  it.each(LESSONS.map((l) => [l.slug, l] as const))('%s has every required section', (_slug, lesson) => {
    expect(lesson.concept.length).toBeGreaterThan(40);
    expect(lesson.whenToUse.length).toBeGreaterThanOrEqual(2);
    expect(lesson.syntax.length).toBeGreaterThanOrEqual(1);
    expect(lesson.commonMistakes.length).toBeGreaterThanOrEqual(3);

    expect(lesson.basicExample.code.length).toBeGreaterThan(20);
    expect(lesson.basicExample.explanation.length).toBeGreaterThan(40);
    expect(lesson.basicExample.title).toBeTruthy();
    expect(lesson.basicExample.prompt).toBeTruthy();
  });

  it.each(LESSONS.map((l) => [l.slug, l] as const))(
    '%s pairs each mistake with a fix',
    (_slug, lesson) => {
      for (const item of lesson.commonMistakes) {
        expect(item.mistake.trim()).toBeTruthy();
        expect(item.fix.trim()).toBeTruthy();
      }
    },
  );

  it('gives every lesson a competitive example and a mini challenge', () => {
    const withoutCompetitive = LESSONS.filter((l) => !l.competitiveExample).map((l) => l.slug);
    const withoutChallenge = LESSONS.filter((l) => !l.miniChallenge).map((l) => l.slug);

    expect(withoutCompetitive).toEqual([]);
    expect(withoutChallenge).toEqual([]);
  });

  it('never reveals the answer in a mini-challenge hint', () => {
    // A hint that contains a full code block defeats the exercise.
    for (const lesson of LESSONS) {
      const hint = lesson.miniChallenge?.hint ?? '';
      expect(hint).not.toContain('#include');
      expect(hint).not.toContain('int main');
    }
  });

  it('covers the mistakes the brief called out by name', () => {
    const loops = lessonForName('Loops')!;
    const joined = loops.commonMistakes.map((m) => m.mistake).join(' ');
    expect(joined).toContain('i <= n');
    expect(joined).toContain('უსასრულო');

    const conditions = lessonForName('პირობითი ოპერატორები')!;
    expect(conditions.commonMistakes.map((m) => m.mistake).join(' ')).toContain('==');

    const variables = lessonForName('ცვლადები და მონაცემთა ტიპები')!;
    const varMistakes = variables.commonMistakes.map((m) => m.mistake).join(' ');
    expect(varMistakes).toContain('გადავსება');
    expect(varMistakes).toContain('გაყოფა');
  });
});
