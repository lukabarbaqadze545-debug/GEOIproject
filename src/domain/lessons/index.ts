/**
 * Lesson lookup.
 *
 * Topics are user records: they can be renamed, reordered, deleted and added
 * to, and their `id` is generated per install — so a lesson cannot be keyed by
 * topic id. The join is by *normalised name*, with an alias list per lesson
 * covering the spellings a user is likely to type.
 *
 * A topic with no lesson is entirely normal (the user added their own), and
 * `lessonForTopic` returning undefined is the supported empty state — never an
 * error.
 */
import { CPP_LESSONS } from './cpp';
import { FOUNDATIONS_LESSONS } from './foundations';
import type { TopicLesson } from './types';
import type { Topic } from '@/domain/types';

export type { CodeExample, LessonExample, LessonMistake, MiniChallenge, TopicLesson } from './types';

/** Every lesson that ships with the app, in curriculum order. */
export const LESSONS: TopicLesson[] = [...CPP_LESSONS, ...FOUNDATIONS_LESSONS];

/**
 * Folds a topic name to a comparable key: lowercase, punctuation and separators
 * collapsed to single spaces. "Input / output", "input output" and "INPUT/OUTPUT"
 * all reduce to `input output`.
 *
 * The character class must include the Georgian ranges — Mkhedruli
 * (U+10D0–U+10FF), Asomtavruli/Nuskhuri (U+10A0–U+10CF, U+2D00–U+2D2F) and
 * Mtavruli (U+1C90–U+1CBF). Without them every Georgian topic name folds to the
 * empty string and *every* topic resolves to whichever lesson was registered
 * last. Mkhedruli is caseless, so `toLowerCase()` leaves it untouched.
 */
export function normaliseTopicName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9+#\u10A0-\u10FF\u1C90-\u1CBF\u2D00-\u2D2F]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const BY_KEY: Map<string, TopicLesson> = (() => {
  const map = new Map<string, TopicLesson>();
  for (const lesson of LESSONS) {
    // The slug itself is a valid key, plus every declared alias.
    for (const key of [lesson.slug, ...lesson.aliases]) {
      map.set(normaliseTopicName(key), lesson);
    }
  }
  return map;
})();

/** Looks a lesson up by raw topic name. Undefined when none ships for it. */
export function lessonForName(name: string): TopicLesson | undefined {
  return BY_KEY.get(normaliseTopicName(name));
}

/** Looks up the lesson for a stored topic record. */
export function lessonForTopic(topic: Pick<Topic, 'name'>): TopicLesson | undefined {
  return lessonForName(topic.name);
}

/** True when a lesson ships for this topic — for badges and counts. */
export function hasLesson(topic: Pick<Topic, 'name'>): boolean {
  return lessonForTopic(topic) !== undefined;
}
