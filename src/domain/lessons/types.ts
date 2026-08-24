/**
 * Lesson content model.
 *
 * Topics are ordinary user records (renameable, deletable, extendable), so
 * lessons cannot be stored on them — a lesson is *editorial content* that ships
 * with the app, while a `Topic` is *the user's state* about it. The two are
 * joined at render time by `lessonForTopic`.
 *
 * Everything here is plain data. React components in `features/topics` render
 * these structures and hold no prose of their own, so adding Binary search,
 * Prefix sums, BFS, DFS, Greedy or DP later is a matter of appending one object
 * to `LESSONS` — no component changes at all.
 */

/** A labelled snippet, used for the syntax reference of a topic. */
export interface CodeExample {
  /** Short heading, e.g. "Range-based for". Optional for single snippets. */
  label?: string;
  code: string;
  /** One line under the snippet, when the code needs framing. */
  caption?: string;
}

/** A worked example: the problem, the code, and why the code is right. */
export interface LessonExample {
  title: string;
  /** What is being solved, in beginner language. */
  prompt: string;
  code: string;
  /** Why it works. Written for someone weeks into C++, not months. */
  explanation: string;
  sampleInput?: string;
  sampleOutput?: string;
}

/**
 * A mistake paired with its correction. Stored as a pair rather than a
 * sentence so the UI can show wrong-vs-right without parsing prose.
 */
export interface LessonMistake {
  mistake: string;
  fix: string;
}

/** A small exercise. The solution is deliberately absent — only a hint. */
export interface MiniChallenge {
  prompt: string;
  sampleInput?: string;
  sampleOutput?: string;
  /** Revealed on demand. Should point at the idea, never give the code. */
  hint: string;
}

export interface TopicLesson {
  /** Stable identifier, independent of the user's topic name. */
  slug: string;
  /** Topic names that map here, normalised. Covers renames and synonyms. */
  aliases: string[];
  concept: string;
  whenToUse: string[];
  syntax: CodeExample[];
  basicExample: LessonExample;
  competitiveExample?: LessonExample;
  commonMistakes: LessonMistake[];
  miniChallenge?: MiniChallenge;
}
