/**
 * Lessons for the "Algorithmic foundations" category of the seed curriculum.
 *
 * Content only — see `./types` for the shape and `./index` for the lookup.
 */
import type { TopicLesson } from './types';

export const FOUNDATIONS_LESSONS: TopicLesson[] = [
  {
    slug: 'time-complexity',
    aliases: ['time complexity', 'complexity', 'big o', 'big-o', 'asymptotics'],
    concept:
      'Complexity describes how the number of steps grows with the input size, written as O(n), O(n log n), O(n^2) and so on. It is the tool that tells you whether an idea will pass *before* you spend twenty minutes coding it.',
    whenToUse: [
      'Immediately after reading the constraints, and before writing any code.',
      'When a solution is correct but times out and you need a faster approach.',
      'When choosing between two ideas — the constraints usually decide for you.',
    ],
    syntax: [
      {
        label: 'The rule of thumb',
        code: `// A judge does roughly 10^8 simple operations per second.
// Aim to stay under about 10^8 steps in total.`,
      },
      {
        label: 'Reading constraints backwards',
        code: `// n <= 10          O(n!) or O(2^n)   brute force everything
// n <= 20          O(2^n)            subsets
// n <= 500         O(n^3)
// n <= 5000        O(n^2)
// n <= 10^5        O(n log n)        sort, set, map
// n <= 10^6        O(n)              single pass
// n <= 10^18       O(log n) or O(1)  maths`,
      },
      {
        label: 'Counting loops',
        code: `for (int i = 0; i < n; i++)          // O(n)

for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++)     // O(n^2)`,
      },
    ],
    basicExample: {
      title: 'Two ways to sum 1..n',
      prompt: 'Compare a loop against a formula for the same answer.',
      code: `// O(n): one step per number
long long slow(long long n) {
    long long s = 0;
    for (long long i = 1; i <= n; i++) s += i;
    return s;
}

// O(1): constant work regardless of n
long long fast(long long n) {
    return n * (n + 1) / 2;
}`,
      explanation:
        'Both return the same value. For n = 1000 nobody would notice the difference, but for n = 10^9 the loop needs a billion steps — several seconds — while the formula needs one multiplication. Same answer, completely different verdict on the judge.',
    },
    competitiveExample: {
      title: 'Choosing an approach from the constraints',
      prompt:
        'Given n numbers, decide whether any two of them sum to a target x. How you solve it depends entirely on how big n is.',
      code: `// n <= 5000  ->  O(n^2) is fine
for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
        if (a[i] + a[j] == x) found = true;

// n <= 10^5  ->  O(n^2) is 10^10 steps: far too slow.
// Sort, then walk two pointers inwards: O(n log n)
sort(a.begin(), a.end());
int i = 0, j = n - 1;
while (i < j) {
    long long s = a[i] + a[j];
    if (s == x) { found = true; break; }
    if (s < x) i++;
    else j--;
}`,
      explanation:
        'The nested loop does about n^2/2 pair checks. At n = 5000 that is 12.5 million — comfortable. At n = 100000 it is 5 billion, which will not finish. Recognising that from the constraint line saves you from writing the wrong solution at all.',
    },
    commonMistakes: [
      {
        mistake: 'Writing the solution first and checking the constraints afterwards.',
        fix: 'Read n first. The constraint is a hint about the intended complexity.',
      },
      {
        mistake: 'Forgetting that sort() inside a loop multiplies the cost.',
        fix: 'A sort in a loop over n is O(n^2 log n). Sort once, outside.',
      },
      {
        mistake: 'Ignoring the cost of operations that look free.',
        fix: 'set and map operations are O(log n), and string concatenation can copy. They add up.',
      },
      {
        mistake: 'Assuming O(n^2) is always too slow.',
        fix: 'At n = 2000 it is only 4 million steps. Complexity is meaningless without the actual n.',
      },
    ],
    miniChallenge: {
      prompt:
        'A problem has n up to 200000 and asks for the number of pairs (i, j) with i < j and a[i] + a[j] = x. What complexity must your solution have, and which approach fits?',
      hint: 'n^2 would be 4·10^10 steps. Look at the table above for what n = 2·10^5 allows, and think about what sorting or a map buys you.',
    },
  },

  {
    slug: 'sorting',
    aliases: ['sorting', 'sort', 'ordering'],
    concept:
      'Sorting arranges data in order, and std::sort does it in O(n log n). Beyond producing sorted output, sorting is a preprocessing step: many problems become easy once the data is in order.',
    whenToUse: [
      'When the answer involves smallest, largest, median or rank.',
      'To group equal values together before counting them.',
      'Before binary search, two-pointer walks, or greedy choices that need order.',
    ],
    syntax: [
      {
        label: 'Basic sorting',
        code: `sort(a.begin(), a.end());                  // ascending
sort(a.begin(), a.end(), greater<int>());  // descending
sort(a, a + n);                            // raw array`,
      },
      {
        label: 'Custom comparator',
        code: `sort(v.begin(), v.end(), [](const auto &x, const auto &y) {
    return x.second < y.second;   // true means x comes first
});`,
      },
      {
        label: 'Sorting a struct',
        code: `struct Item { int w, v; };

sort(items.begin(), items.end(), [](const Item &a, const Item &b) {
    if (a.w != b.w) return a.w < b.w;
    return a.v > b.v;             // tie-break
});`,
      },
    ],
    basicExample: {
      title: 'Sort and print',
      prompt: 'Read n values and print them in increasing order.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;

    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];

    sort(a.begin(), a.end());

    for (int x : a) cout << x << " ";
    cout << "\\n";
    return 0;
}`,
      explanation:
        'sort rearranges the range in place between the two iterators. a.begin() points at the first element and a.end() just past the last, which is the convention every STL algorithm uses.',
      sampleInput: `5
5 3 8 1 9`,
      sampleOutput: '1 3 5 8 9',
    },
    competitiveExample: {
      title: 'Maximum number of non-overlapping meetings',
      prompt:
        'Given n meetings with start and end times, choose as many as possible that do not overlap. Sorting by end time makes the greedy choice obvious.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;

    vector<pair<int,int>> m(n);      // (end, start)
    for (int i = 0; i < n; i++) {
        int s, e;
        cin >> s >> e;
        m[i] = {e, s};
    }

    sort(m.begin(), m.end());        // by end time

    int count = 0, lastEnd = -1;
    for (auto [end, start] : m) {
        if (start >= lastEnd) {
            count++;
            lastEnd = end;
        }
    }

    cout << count << "\\n";
    return 0;
}`,
      explanation:
        'Storing the end time as .first means the default pair ordering already sorts by end. Taking the meeting that finishes earliest always leaves the most room for the rest, so one pass after sorting gives the answer. The sort is what turns a hard-looking selection problem into a single loop.',
      sampleInput: `3
1 3
2 5
4 6`,
      sampleOutput: '2',
    },
    commonMistakes: [
      {
        mistake: 'Writing a comparator that returns true for equal elements.',
        fix: 'The comparator must be a strict ordering. Use <, never <=, or sort can crash.',
      },
      {
        mistake: 'Sorting a vector of pairs and expecting order by .second.',
        fix: 'The default is by .first. Reorder the pair or pass a comparator.',
      },
      {
        mistake: 'Sorting values alone when you needed to know where they came from.',
        fix: 'Sort pairs of (value, index) so the original position travels with the value.',
      },
      {
        mistake: 'Calling sort(a.begin(), a.end()) on an array pointer.',
        fix: 'Raw arrays use sort(a, a + n).',
      },
      {
        mistake: 'Sorting inside a loop that already runs n times.',
        fix: 'Sort once before the loop; sorting repeatedly is usually the cause of the timeout.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read n values and print the third smallest. Assume n is at least 3.',
      sampleInput: `6
9 2 7 1 5 3`,
      sampleOutput: '3',
      hint: 'Once the data is sorted, the k-th smallest is at a fixed index. Remember indices start at 0.',
    },
  },

  {
    slug: 'simulation',
    aliases: ['simulation', 'simulate', 'implementation'],
    concept:
      'A simulation problem tells you exactly what happens and asks you to carry it out faithfully. There is no clever insight to find — the difficulty is entirely in reading carefully and implementing without slips.',
    whenToUse: [
      'When the statement describes a process step by step: a robot moving, a queue serving, a game playing out.',
      'When constraints are small enough that following the rules literally is fast enough.',
      'As a brute-force reference to check a cleverer solution against.',
    ],
    syntax: [
      {
        label: 'Stepping through a process',
        code: `for (int step = 0; step < k; step++) {
    // apply exactly one rule from the statement
}`,
      },
      {
        label: 'Moving on a grid',
        code: `int dr[4] = {-1, 1, 0, 0};
int dc[4] = {0, 0, -1, 1};   // up, down, left, right

int nr = r + dr[d];
int nc = c + dc[d];`,
      },
      {
        label: 'Staying inside the grid',
        code: `if (nr >= 0 && nr < n && nc >= 0 && nc < m) {
    // safe to use grid[nr][nc]
}`,
      },
    ],
    basicExample: {
      title: 'Follow a sequence of moves',
      prompt:
        'A robot starts at position 0. Read a string of moves where L means one step left and R means one step right. Print where it ends up.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    cin >> s;

    int pos = 0;
    for (char c : s) {
        if (c == 'L') pos--;
        else if (c == 'R') pos++;
    }

    cout << pos << "\\n";
    return 0;
}`,
      explanation:
        'Each character is one instruction, applied in order to a single variable holding the current state. That is the whole shape of a simulation: a state, and a loop that applies one rule per step.',
      sampleInput: 'RRLRL',
      sampleOutput: '1',
    },
    competitiveExample: {
      title: 'Walking a grid with walls',
      prompt:
        'An n×m grid contains . for open cells and # for walls. Starting at the top-left, follow a string of moves; a move into a wall or off the grid is ignored. Print the final position (1-based).',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n, m;
    cin >> n >> m;

    vector<string> g(n);
    for (int i = 0; i < n; i++) cin >> g[i];

    string moves;
    cin >> moves;

    int r = 0, c = 0;
    for (char mv : moves) {
        int nr = r, nc = c;
        if (mv == 'U') nr--;
        else if (mv == 'D') nr++;
        else if (mv == 'L') nc--;
        else if (mv == 'R') nc++;

        // Ignore the move if it leaves the grid or hits a wall.
        if (nr < 0 || nr >= n || nc < 0 || nc >= m) continue;
        if (g[nr][nc] == '#') continue;

        r = nr;
        c = nc;
    }

    cout << r + 1 << " " << c + 1 << "\\n";
    return 0;
}`,
      explanation:
        'The candidate position is computed into nr/nc first and only committed once both checks pass — that ordering is what keeps the bounds check from ever reading out of range. Storing the grid as a vector<string> lets g[r][c] work directly. The +1 at the end converts to the 1-based output the statement asked for.',
      sampleInput: `2 3
...
.#.
RRD`,
      sampleOutput: '1 3',
    },
    commonMistakes: [
      {
        mistake: 'Checking the grid cell before checking the bounds.',
        fix: 'Test the bounds first — reading g[-1][0] is undefined behaviour, not an error.',
      },
      {
        mistake: 'Updating the position before validating the move.',
        fix: 'Compute the candidate into separate variables and commit only if it is legal.',
      },
      {
        mistake: 'Mixing 0-based internal indices with 1-based output.',
        fix: 'Work 0-based throughout and convert once, at the point of printing.',
      },
      {
        mistake: 'Skipping a rule mentioned in one sentence of the statement.',
        fix: 'Re-read the statement after coding and tick off each rule against your code.',
      },
      {
        mistake: 'Simulating k steps when k can be 10^18.',
        fix: 'If the step count is huge, look for a cycle — the state usually repeats.',
      },
    ],
    miniChallenge: {
      prompt:
        'A light starts off. Read a string of commands where P presses the switch (toggling it) and I does nothing. Print ON or OFF at the end.',
      sampleInput: 'PIPP',
      sampleOutput: 'ON',
      hint: 'One bool is the whole state. Toggling is state = !state — and notice the answer only depends on how many P characters there are.',
    },
  },

  {
    slug: 'brute-force',
    aliases: [
      'brute force / complete search',
      'brute force complete search',
      'brute force',
      'complete search',
      'exhaustive search',
    ],
    concept:
      'Brute force tries every possibility and keeps the best. It is often dismissed as naive, but when the constraints are small it is the correct answer: it is fast to write and hard to get wrong.',
    whenToUse: [
      'When n is small — roughly n ≤ 10 for permutations, n ≤ 20 for subsets, n ≤ 5000 for pairs.',
      'When you cannot see the clever solution and partial credit is on the table.',
      'To generate correct answers for small cases and test a faster solution against them.',
    ],
    syntax: [
      {
        label: 'Every pair',
        code: `for (int i = 0; i < n; i++)
    for (int j = i + 1; j < n; j++)
        // each unordered pair exactly once`,
      },
      {
        label: 'Every subset (n <= 20)',
        code: `for (int mask = 0; mask < (1 << n); mask++) {
    for (int i = 0; i < n; i++) {
        if (mask & (1 << i)) {
            // element i is in this subset
        }
    }
}`,
      },
      {
        label: 'Every permutation',
        code: `sort(a.begin(), a.end());
do {
    // a is one permutation
} while (next_permutation(a.begin(), a.end()));`,
        caption: 'next_permutation needs the data sorted first, or it stops early.',
      },
    ],
    basicExample: {
      title: 'Find a pair that sums to x',
      prompt: 'Read n values and a target x. Print YES if some two of them add up to x.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n, x;
    cin >> n >> x;

    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];

    bool found = false;
    for (int i = 0; i < n && !found; i++) {
        for (int j = i + 1; j < n; j++) {
            if (a[i] + a[j] == x) { found = true; break; }
        }
    }

    cout << (found ? "YES" : "NO") << "\\n";
    return 0;
}`,
      explanation:
        'Starting the inner loop at i + 1 checks each unordered pair exactly once and never pairs an element with itself. The && !found in the outer condition stops the search as soon as an answer is known.',
      sampleInput: `5 9
2 7 11 4 5`,
      sampleOutput: 'YES',
    },
    competitiveExample: {
      title: 'Best subset under a weight limit',
      prompt:
        'Given n ≤ 20 items with a weight and a value, choose a subset whose total weight is at most W and whose value is as large as possible.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    long long W;
    cin >> n >> W;

    vector<long long> w(n), v(n);
    for (int i = 0; i < n; i++) cin >> w[i] >> v[i];

    long long best = 0;
    for (int mask = 0; mask < (1 << n); mask++) {
        long long tw = 0, tv = 0;
        for (int i = 0; i < n; i++) {
            if (mask & (1 << i)) {
                tw += w[i];
                tv += v[i];
            }
        }
        if (tw <= W) best = max(best, tv);
    }

    cout << best << "\\n";
    return 0;
}`,
      explanation:
        'Each of the 2^n values of mask represents one subset: bit i set means item i is included. With n = 20 that is about a million subsets, each costing 20 steps — roughly 2·10^7 operations, which fits comfortably. At n = 30 the same code would need a thousand times longer, which is where dynamic programming takes over.',
      sampleInput: `3 5
2 3
3 4
4 6`,
      sampleOutput: '7',
    },
    commonMistakes: [
      {
        mistake: 'Starting the inner loop at j = 0 and counting every pair twice.',
        fix: 'Use j = i + 1 for unordered pairs.',
      },
      {
        mistake: 'Writing 1 << n where n is large enough to overflow an int.',
        fix: 'Beyond 31 bits use 1LL << n — and reconsider, since 2^31 subsets is too slow anyway.',
      },
      {
        mistake: 'Forgetting to sort before next_permutation.',
        fix: 'It only generates permutations after the current one, so start from the sorted order.',
      },
      {
        mistake: 'Brute forcing without checking the constraints first.',
        fix: 'Multiply out the work. If it exceeds about 10^8 steps, the approach is wrong.',
      },
      {
        mistake: 'Not initialising the running best to a safe value.',
        fix: 'Start at 0 only if 0 is achievable; otherwise use a very negative sentinel.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read n (n ≤ 8) values and print the largest sum achievable by any subset whose size is exactly 3.',
      sampleInput: `5
4 1 9 7 2`,
      sampleOutput: '20',
      hint: 'Three nested loops work directly, or enumerate every mask and skip those whose number of set bits is not 3 — __builtin_popcount(mask) counts them.',
    },
  },
];
