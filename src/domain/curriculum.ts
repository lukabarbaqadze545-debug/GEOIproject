/**
 * The starting curriculum.
 *
 * This is a seed, not a fixed syllabus: topics are ordinary records the user
 * can rename, restatus, reorder or extend. Order within a category is the
 * order they are worth learning in.
 */

export interface SeedTopic {
  name: string;
  category: string;
  notes: string;
}

export const CPP_CATEGORY = 'C++';
export const FOUNDATIONS_CATEGORY = 'Algorithmic foundations';

export const SEED_TOPICS: SeedTopic[] = [
  {
    name: 'Basic syntax',
    category: CPP_CATEGORY,
    notes: 'Program structure, main(), headers, statements, comments, compilation.',
  },
  {
    name: 'Input / output',
    category: CPP_CATEGORY,
    notes: 'cin/cout, reading until EOF, fast I/O (sync_with_stdio, tie), formatted output.',
  },
  {
    name: 'Variables and types',
    category: CPP_CATEGORY,
    notes: 'int vs long long, overflow limits, char, bool, double precision, casting.',
  },
  {
    name: 'Conditions',
    category: CPP_CATEGORY,
    notes: 'if/else, comparison and logical operators, ternary, switch.',
  },
  {
    name: 'Loops',
    category: CPP_CATEGORY,
    notes: 'for, while, do-while, break/continue, nested loops, loop invariants.',
  },
  {
    name: 'Functions',
    category: CPP_CATEGORY,
    notes: 'Parameters, return values, pass by value vs reference, scope, recursion basics.',
  },
  {
    name: 'Arrays',
    category: CPP_CATEGORY,
    notes: 'Fixed arrays, 2D arrays, bounds, global vs local arrays, initialisation.',
  },
  {
    name: 'Vector',
    category: CPP_CATEGORY,
    notes: 'push_back, size, resize, iteration, 2D vectors, passing by reference.',
  },
  {
    name: 'String',
    category: CPP_CATEGORY,
    notes: 'std::string operations, substr, find, comparison, char arithmetic.',
  },
  {
    name: 'Pair',
    category: CPP_CATEGORY,
    notes: 'make_pair, first/second, pairs in vectors, sorting by second element.',
  },
  {
    name: 'STL basics',
    category: CPP_CATEGORY,
    notes: 'sort, reverse, min/max, accumulate, set, map, iterators, lower_bound.',
  },
  {
    name: 'Time complexity',
    category: FOUNDATIONS_CATEGORY,
    notes: 'Big-O, counting operations, ~10^8 operations per second, choosing an approach from constraints.',
  },
  {
    name: 'Sorting',
    category: FOUNDATIONS_CATEGORY,
    notes: 'std::sort, custom comparators, stable_sort, sorting as a preprocessing step.',
  },
  {
    name: 'Simulation',
    category: FOUNDATIONS_CATEGORY,
    notes: 'Implementing the statement literally and carefully; grid and step-by-step problems.',
  },
  {
    name: 'Brute force / complete search',
    category: FOUNDATIONS_CATEGORY,
    notes: 'Enumerating all candidates, nested loops, subsets, permutations, pruning.',
  },
];

/* ------------------------------------------------------------------ */
/* Week 1 training plan                                                */
/* ------------------------------------------------------------------ */

export interface SeedDay {
  /** Offset from the start of the training week (0 = day one). */
  offset: number;
  title: string;
  goal: string;
  /** Topic names, matched against the seeded curriculum. */
  topics: string[];
  targetStudyMinutes: number;
  targetProblems: number;
  tasks: { text: string; estimatedMinutes: number; topic?: string }[];
  notes?: string;
}

/**
 * Seven days covering the Week 1 syllabus. Targets add up to 24 problems,
 * inside the 15–25 goal, with the timed contest on day six and the weekly
 * report written on day seven. Nothing is pre-completed — these are goals.
 */
export const WEEK_ONE_PLAN: SeedDay[] = [
  {
    offset: 0,
    title: 'Day 1 — C++ foundations',
    goal: 'Write, compile and run C++ confidently. Read input and print output without thinking about it.',
    topics: ['Basic syntax', 'Input / output', 'Variables and types'],
    targetStudyMinutes: 90,
    targetProblems: 3,
    tasks: [
      { text: 'C++ basic syntax — program structure and compilation', estimatedMinutes: 30, topic: 'Basic syntax' },
      { text: 'Input/output — cin, cout, reading n numbers, reading until EOF', estimatedMinutes: 30, topic: 'Input / output' },
      { text: 'Variables and types — int vs long long, overflow limits', estimatedMinutes: 30, topic: 'Variables and types' },
      { text: 'Solve 3 introductory problems', estimatedMinutes: 45 },
      { text: 'Write daily notes', estimatedMinutes: 10 },
    ],
    notes: 'Write down the exact limits of int and long long. You will need them all year.',
  },
  {
    offset: 1,
    title: 'Day 2 — Conditions and loops',
    goal: 'Translate a statement into correct control flow on the first try.',
    topics: ['Conditions', 'Loops'],
    targetStudyMinutes: 120,
    targetProblems: 4,
    tasks: [
      { text: 'Conditions — if/else chains, logical operators, ternary', estimatedMinutes: 45, topic: 'Conditions' },
      { text: 'Loops — for, while, nested loops, break/continue', estimatedMinutes: 60, topic: 'Loops' },
      { text: 'Solve 4 problems using loops and conditions', estimatedMinutes: 60 },
      { text: "Review yesterday's mistakes", estimatedMinutes: 15 },
      { text: 'Write daily notes', estimatedMinutes: 10 },
    ],
  },
  {
    offset: 2,
    title: 'Day 3 — Functions',
    goal: 'Split a solution into functions and stop repeating code.',
    topics: ['Functions'],
    targetStudyMinutes: 90,
    targetProblems: 3,
    tasks: [
      { text: 'Functions — parameters, return values, scope', estimatedMinutes: 45, topic: 'Functions' },
      { text: 'Pass by value vs pass by reference — write both and compare', estimatedMinutes: 30, topic: 'Functions' },
      { text: 'Solve 3 problems, each with at least one helper function', estimatedMinutes: 60 },
      { text: "Review yesterday's mistakes", estimatedMinutes: 15 },
      { text: 'Write daily notes', estimatedMinutes: 10 },
    ],
  },
  {
    offset: 3,
    title: 'Day 4 — Arrays and vector',
    goal: 'Store and process sequences without indexing errors.',
    topics: ['Arrays', 'Vector'],
    targetStudyMinutes: 120,
    targetProblems: 4,
    tasks: [
      { text: 'Arrays — 1D and 2D, bounds, initialisation', estimatedMinutes: 45, topic: 'Arrays' },
      { text: 'Vector — push_back, size, resize, iteration, 2D vectors', estimatedMinutes: 45, topic: 'Vector' },
      { text: 'Solve 4 array/vector problems', estimatedMinutes: 75 },
      { text: 'Log every off-by-one error in the Mistake Book', estimatedMinutes: 10 },
      { text: 'Write daily notes', estimatedMinutes: 10 },
    ],
    notes: 'Off-by-one errors are the most common bug this week. Record every single one.',
  },
  {
    offset: 4,
    title: 'Day 5 — Strings and pairs',
    goal: 'Handle text and paired data comfortably.',
    topics: ['String', 'Pair'],
    targetStudyMinutes: 100,
    targetProblems: 3,
    tasks: [
      { text: 'String — substr, find, comparison, char arithmetic', estimatedMinutes: 45, topic: 'String' },
      { text: 'Pair — first/second, vector<pair>, sorting by second', estimatedMinutes: 30, topic: 'Pair' },
      { text: 'Solve 3 string/pair problems', estimatedMinutes: 60 },
      { text: "Review this week's mistakes so far", estimatedMinutes: 20 },
      { text: 'Write daily notes', estimatedMinutes: 10 },
    ],
  },
  {
    offset: 5,
    title: 'Day 6 — STL, sorting and a timed contest',
    goal: 'Use the STL instead of writing it yourself, then test everything under time pressure.',
    topics: ['STL basics', 'Sorting'],
    targetStudyMinutes: 120,
    targetProblems: 4,
    tasks: [
      { text: 'STL basics — sort, min/max, set, map, lower_bound', estimatedMinutes: 50, topic: 'STL basics' },
      { text: 'Sorting — custom comparators, sorting as preprocessing', estimatedMinutes: 30, topic: 'Sorting' },
      { text: 'Run the Week 1 practice contest (90 minutes, 4 problems)', estimatedMinutes: 90 },
      { text: 'Fill in the contest review immediately afterwards', estimatedMinutes: 20 },
    ],
    notes: 'Treat the contest as real: no editorials, no hints, phone away.',
  },
  {
    offset: 6,
    title: 'Day 7 — Complexity, brute force and review',
    goal: 'Choose an approach from the constraints, then review the whole week honestly.',
    topics: ['Time complexity', 'Simulation', 'Brute force / complete search'],
    targetStudyMinutes: 120,
    targetProblems: 3,
    tasks: [
      { text: 'Time complexity — read constraints, estimate operations, pick an approach', estimatedMinutes: 45, topic: 'Time complexity' },
      { text: 'Simulation and brute force — solve 3 problems', estimatedMinutes: 60 },
      { text: 'Upsolve every contest problem you did not solve', estimatedMinutes: 45 },
      { text: 'Write the Week 1 weekly report', estimatedMinutes: 30 },
      { text: 'Set goals for Week 2', estimatedMinutes: 15 },
    ],
    notes: 'The weekly report is the most valuable 30 minutes of the week. Be specific and honest.',
  },
];

export const WEEK_ONE_CONTEST = {
  name: 'Week 1 practice contest',
  source: 'Self-organised',
  durationMinutes: 90,
  /** Deliberately unnamed: you pick the problems when you sit down. */
  problems: [
    { label: 'A', hint: 'Warm-up: I/O and a loop' },
    { label: 'B', hint: 'Conditions or simple simulation' },
    { label: 'C', hint: 'Arrays / vector with sorting' },
    { label: 'D', hint: 'Brute force with a small constraint' },
  ],
  dayOffset: 5,
};
