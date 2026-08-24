/**
 * Lessons for the C++ category of the seed curriculum.
 *
 * Content only — see `./types` for the shape and `./index` for the lookup.
 * Written for a student who started C++ recently and is aiming at GEOI, so
 * examples stay short and every competitive example is deliberately easy.
 */
import type { TopicLesson } from './types';

export const CPP_LESSONS: TopicLesson[] = [
  {
    slug: 'basic-syntax',
    aliases: ['basic syntax', 'syntax', 'c++ basics', 'hello world'],
    concept:
      'Every C++ program is a set of instructions inside functions, and execution always begins at main(). The compiler turns your text into a program, and it is strict: a missing semicolon or brace is an error, not a warning.',
    whenToUse: [
      'Every single program you write — this is the frame everything else sits in.',
      'When a solution will not compile and you need to find the structural mistake.',
      'When setting up a template you reuse at the start of every contest.',
    ],
    syntax: [
      {
        label: 'The smallest complete program',
        code: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello" << endl;
    return 0;
}`,
      },
      {
        label: 'Comments',
        code: `// a single-line comment

/* a comment
   over several lines */`,
      },
    ],
    basicExample: {
      title: 'Print a fixed message',
      prompt: 'Write a program that prints Hello, GEOI! on its own line.',
      code: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, GEOI!" << endl;
    return 0;
}`,
      explanation:
        '#include <iostream> brings in the input/output tools. main() is where the program starts. cout sends text to the screen, << pushes values into it, and endl ends the line. return 0 tells the system the program finished normally.',
      sampleOutput: 'Hello, GEOI!',
    },
    competitiveExample: {
      title: 'A contest template',
      prompt:
        'Most competitive solutions start from the same skeleton. Having it memorised saves a minute at the start of every problem.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    cin >> n;
    cout << n << "\\n";
    return 0;
}`,
      explanation:
        'bits/stdc++.h includes the whole standard library in one line, which is allowed on most judges. The two ios lines make reading and writing much faster — worth having by default when input is large. Note "\\n" instead of endl: endl also flushes the output, which is slow in a loop.',
    },
    commonMistakes: [
      {
        mistake: 'Forgetting the semicolon at the end of a statement.',
        fix: 'Every statement ends with ; — the error is often reported on the *next* line, so look one line up.',
      },
      {
        mistake: 'Writing code outside of any function.',
        fix: 'Statements must live inside a function body. Only #include, using and declarations sit at the top level.',
      },
      {
        mistake: 'Mismatched braces after editing a loop.',
        fix: 'Indent consistently — an unbalanced { is almost always visible from the indentation.',
      },
      {
        mistake: 'Using cout without including <iostream>.',
        fix: 'Include <iostream>, or use <bits/stdc++.h> if your judge allows it.',
      },
    ],
    miniChallenge: {
      prompt:
        'Write a program that prints your name on the first line and the number 2026 on the second line, using a single cout statement.',
      sampleOutput: `Luka
2026`,
      hint: 'You can chain << as many times as you like, and "\\n" is a value you can push in just like text.',
    },
  },

  {
    slug: 'input-output',
    aliases: ['input / output', 'input output', 'io', 'i/o', 'cin cout', 'reading input'],
    concept:
      'Competitive problems feed your program text on standard input and read your answer from standard output. cin reads values, cout writes them, and both skip whitespace for you — so reading is usually simpler than it looks.',
    whenToUse: [
      'Every problem: getting the data in and the answer out correctly is half the battle.',
      'When the input size is unknown and you must read until it runs out.',
      'When a solution is correct but exceeds the time limit purely on I/O volume.',
    ],
    syntax: [
      {
        label: 'Reading and writing',
        code: `int n;
cin >> n;

int a, b;
cin >> a >> b;

cout << a + b << "\\n";`,
      },
      {
        label: 'Reading n values',
        code: `int n;
cin >> n;
for (int i = 0; i < n; i++) {
    int x;
    cin >> x;
}`,
      },
      {
        label: 'Reading until input ends',
        code: `int x;
while (cin >> x) {
    // runs once per value, stops at end of input
}`,
      },
      {
        label: 'Fast input/output',
        code: `ios::sync_with_stdio(false);
cin.tie(nullptr);`,
        caption: 'Put these two lines first inside main() when the input is large.',
      },
    ],
    basicExample: {
      title: 'Add two numbers',
      prompt: 'Read two integers from input and print their sum.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    cout << a + b << "\\n";
    return 0;
}`,
      explanation:
        'cin >> a >> b reads two whitespace-separated numbers — a newline and a space are treated the same, so it does not matter whether the input is on one line or two. The sum is then printed followed by a newline.',
      sampleInput: '3 5',
      sampleOutput: '8',
    },
    competitiveExample: {
      title: 'Sum of n numbers (CSES-style)',
      prompt:
        'The first line contains n. The second line contains n integers. Print their sum. Because n can be large, the total may not fit in an int.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    cin >> n;

    long long sum = 0;
    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        sum += x;
    }

    cout << sum << "\\n";
    return 0;
}`,
      explanation:
        'The count comes first, so a plain for loop reads exactly n values — no need to store them, since only the total matters. sum is long long because 200000 values of up to 10^9 each overflow an int long before the end.',
      sampleInput: `5
1 2 3 4 5`,
      sampleOutput: '15',
    },
    commonMistakes: [
      {
        mistake: 'Printing extra text such as "The answer is: ".',
        fix: 'Judges compare output exactly. Print only what the statement asks for.',
      },
      {
        mistake: 'Using endl inside a loop that prints 10^5 lines.',
        fix: 'Use "\\n". endl flushes every time, which can turn a fast solution into a timeout.',
      },
      {
        mistake: 'Mixing cin >> x with getline and losing a line.',
        fix: 'cin >> leaves the newline behind. Call cin.ignore() before the first getline.',
      },
      {
        mistake: 'Reading into an int when the value can exceed 2·10^9.',
        fix: 'Read into a long long, and check the constraints before choosing the type.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read an unknown number of integers until the input ends, and print how many of them were even.',
      sampleInput: '4 7 10 3 8',
      sampleOutput: '3',
      hint: 'while (cin >> x) stops on its own at end of input. A number is even when x % 2 == 0.',
    },
  },

  {
    slug: 'variables-and-types',
    aliases: ['variables and types', 'variables', 'types', 'data types', 'variables & types'],
    concept:
      'A variable is a named box holding a value, and its type decides what fits and how arithmetic behaves. In competitive programming the type is a correctness question, not a style question: the wrong one silently produces wrong answers.',
    whenToUse: [
      'Before writing any solution: read the constraints and pick types that cannot overflow.',
      'Whenever a value is multiplied — products overflow far sooner than sums.',
      'When a problem involves division and you must decide between integer and real arithmetic.',
    ],
    syntax: [
      {
        label: 'Declaring variables',
        code: `int n = 10;
long long big = 1000000000000LL;
double d = 2.5;
char c = 'a';
bool ok = true;`,
      },
      {
        label: 'The limits that matter',
        code: `// int        about -2*10^9 .. 2*10^9
// long long  about -9*10^18 .. 9*10^18`,
        caption: 'If a value can exceed roughly 2 billion, it must be long long.',
      },
      {
        label: 'Casting',
        code: `int a = 7, b = 2;
double exact = (double)a / b;   // 3.5
int whole = a / b;              // 3`,
      },
    ],
    basicExample: {
      title: 'Integer division versus real division',
      prompt: 'Read two integers and print both their integer quotient and their exact quotient.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;

    cout << a / b << "\\n";
    cout << (double)a / b << "\\n";
    return 0;
}`,
      explanation:
        'a / b with two ints throws away the fractional part — 7 / 2 is 3, not 3.5. Casting one side to double makes the whole expression real, giving 3.5. The cast must happen *before* the division; (double)(a / b) would still be 3.',
      sampleInput: '7 2',
      sampleOutput: `3
3.5`,
    },
    competitiveExample: {
      title: 'Sum of the first n numbers',
      prompt:
        'Given n up to 10^9, print 1 + 2 + ... + n. A loop is far too slow, and the formula overflows if you are careless.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    long long n;
    cin >> n;
    cout << n * (n + 1) / 2 << "\\n";
    return 0;
}`,
      explanation:
        'Declaring n as long long is what makes this correct. With n as an int, n * (n + 1) is computed in int arithmetic and overflows around n = 46341, producing a negative answer — before the result is ever stored anywhere wider.',
      sampleInput: '1000000000',
      sampleOutput: '500000000500000000',
    },
    commonMistakes: [
      {
        mistake: 'Integer overflow: int a = 100000; a * a is wrong.',
        fix: 'Make at least one operand long long: (long long)a * a. Widening the result afterwards is too late.',
      },
      {
        mistake: 'Integer division truncating a fraction you needed.',
        fix: 'Cast to double before dividing, or restructure to avoid division entirely.',
      },
      {
        mistake: 'Comparing doubles with ==.',
        fix: 'Compare with a tolerance: fabs(x - y) < 1e-9. Rounding makes exact equality unreliable.',
      },
      {
        mistake: 'Using an uninitialised variable.',
        fix: 'Give every local variable a starting value; an uninitialised int holds whatever was in memory.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read an integer n (up to 10^9) and print n squared. Make sure your answer is right for n = 1000000000.',
      sampleInput: '1000000000',
      sampleOutput: '1000000000000000000',
      hint: 'The result needs long long — but so does the multiplication itself, not just the variable you store it in.',
    },
  },

  {
    slug: 'conditions',
    aliases: ['conditions', 'if', 'if else', 'conditionals', 'branching'],
    concept:
      'Conditions let a program choose between paths. if runs a block when a test is true, else covers the rest, and else if chains several cases. Getting the order and the boundaries right is where most beginner bugs live.',
    whenToUse: [
      'Any time the answer depends on a case distinction — sign, parity, range, comparison.',
      'Guarding against invalid situations before using a value (empty input, division by zero).',
      'Deciding what to print at the end of a problem: "YES" versus "NO".',
    ],
    syntax: [
      {
        label: 'if / else if / else',
        code: `if (x > 0) {
    cout << "positive";
} else if (x < 0) {
    cout << "negative";
} else {
    cout << "zero";
}`,
      },
      {
        label: 'Comparison and logic',
        code: `==  !=  <  >  <=  >=
&&  (and)    ||  (or)    !  (not)`,
      },
      {
        label: 'Ternary',
        code: `cout << (a > b ? a : b) << "\\n";`,
        caption: 'A compact if/else that produces a value.',
      },
    ],
    basicExample: {
      title: 'Classify a number',
      prompt: 'Read an integer and print whether it is positive, negative or zero.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int x;
    cin >> x;

    if (x > 0) {
        cout << "positive\\n";
    } else if (x < 0) {
        cout << "negative\\n";
    } else {
        cout << "zero\\n";
    }
    return 0;
}`,
      explanation:
        'The three branches cover every possible integer with no overlap. Because they are chained with else, exactly one runs — the moment a test succeeds the rest are skipped, so zero is only reached when both comparisons failed.',
      sampleInput: '-4',
      sampleOutput: 'negative',
    },
    competitiveExample: {
      title: 'Can these lengths form a triangle?',
      prompt:
        'Given three side lengths, print YES if a triangle with those sides exists and NO otherwise.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    long long a, b, c;
    cin >> a >> b >> c;

    if (a + b > c && a + c > b && b + c > a) {
        cout << "YES\\n";
    } else {
        cout << "NO\\n";
    }
    return 0;
}`,
      explanation:
        'A triangle exists exactly when every pair of sides is longer than the third, so all three tests must hold — hence &&. The sides are long long because a + b is compared against c and the sum could overflow an int for large inputs.',
      sampleInput: '3 4 5',
      sampleOutput: 'YES',
    },
    commonMistakes: [
      {
        mistake: 'Writing if (x = 5) instead of if (x == 5).',
        fix: '= assigns and the test becomes "is 5 truthy", which is always true. Use == to compare.',
      },
      {
        mistake: 'Ordering else if branches so an earlier one swallows a later case.',
        fix: 'Put the most specific condition first; the chain stops at the first match.',
      },
      {
        mistake: 'Using && where || was meant (or the reverse).',
        fix: '&& needs every part true, || needs any part true. Read the sentence aloud to check.',
      },
      {
        mistake: 'Forgetting braces and attaching only one statement to the if.',
        fix: 'Always use braces. Without them only the next single statement is conditional.',
      },
      {
        mistake: 'Chaining comparisons as a < b < c.',
        fix: 'That parses as (a < b) < c. Write a < b && b < c.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read three integers and print the largest of them, without using any library function.',
      sampleInput: '4 9 2',
      sampleOutput: '9',
      hint: 'Start by assuming the first is the largest, then compare it against each of the other two in turn.',
    },
  },

  {
    slug: 'loops',
    aliases: ['loops', 'loop', 'for', 'while', 'iteration'],
    concept:
      'A loop repeats a block of code. for is for a known number of repetitions, while is for "keep going until something changes". Loops are how a program does work proportional to the input size.',
    whenToUse: [
      'Reading or processing n values.',
      'Trying every candidate answer when the search space is small.',
      'Repeating a step until a condition is met — a simulation, a countdown, a search.',
    ],
    syntax: [
      {
        label: 'for',
        code: `for (int i = 0; i < n; i++) {
    // ...
}`,
      },
      {
        label: 'while',
        code: `while (condition) {
    // ...
}`,
      },
      {
        label: 'Range-based for',
        code: `for (int x : a) {
    cout << x << " ";
}`,
        caption: 'Visits every element of a container without an index.',
      },
      {
        label: 'Nested loops',
        code: `for (int i = 0; i < n; i++) {
    for (int j = 0; j < m; j++) {
        // runs n*m times
    }
}`,
      },
    ],
    basicExample: {
      title: 'Print 1 to n',
      prompt: 'Read n and print every number from 1 to n on one line, separated by spaces.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;

    for (int i = 1; i <= n; i++) {
        cout << i << " ";
    }
    cout << "\\n";
    return 0;
}`,
      explanation:
        'The loop starts at i = 1 and continues while i <= n, so n itself is included — that is why the test is <= and not <. i++ moves to the next value each pass. Starting at 0 with i < n would print 0..n-1 instead.',
      sampleInput: '5',
      sampleOutput: '1 2 3 4 5',
    },
    competitiveExample: {
      title: 'Count divisors of n',
      prompt:
        'Given n up to 10^6, print how many positive integers divide it exactly. Trying every number up to n is fine at this size.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;

    int count = 0;
    for (int d = 1; d <= n; d++) {
        if (n % d == 0) count++;
    }

    cout << count << "\\n";
    return 0;
}`,
      explanation:
        'Every candidate divisor from 1 to n is tested with the modulo operator: n % d == 0 means d divides n exactly. This does about n steps, which is comfortable for n = 10^6. For much larger n you would loop only to sqrt(n) and count divisors in pairs.',
      sampleInput: '12',
      sampleOutput: '6',
    },
    commonMistakes: [
      {
        mistake: 'Using i <= n when the valid indices are 0..n-1.',
        fix: 'For arrays use i < n. The <= form reads one past the end.',
      },
      {
        mistake: 'An infinite loop because the condition never becomes false.',
        fix: 'Check that something inside the body actually moves the condition towards false.',
      },
      {
        mistake: 'Forgetting to update the counter in a while loop.',
        fix: 'A while loop has no built-in i++ — the increment must be written in the body.',
      },
      {
        mistake: 'Starting at the wrong index and dropping the first or last item.',
        fix: 'Decide whether the problem counts from 0 or 1 and write the bounds to match.',
      },
      {
        mistake: 'Declaring the accumulator inside the loop, resetting it every pass.',
        fix: 'Declare sums and counters before the loop.',
      },
      {
        mistake: 'Reusing the same variable name in nested loops.',
        fix: 'Use i for the outer and j for the inner; shadowing makes the inner loop clobber the outer.',
      },
    ],
    miniChallenge: {
      prompt: 'Read n and print the numbers from n down to 1 on one line.',
      sampleInput: '5',
      sampleOutput: '5 4 3 2 1',
      hint: 'A for loop can count downwards: start at n, continue while the counter is at least 1, and decrease it each pass.',
    },
  },

  {
    slug: 'functions',
    aliases: ['functions', 'function', 'procedures', 'methods'],
    concept:
      'A function is a named piece of code that takes inputs and usually returns a value. Functions let you name an idea once and reuse it, which shortens solutions and makes bugs easier to isolate.',
    whenToUse: [
      'When the same few lines appear more than twice.',
      'When a step deserves a name — isPrime, distance, canFit — so main() reads like the plan.',
      'For recursion, where a function calling itself is the natural expression of the problem.',
    ],
    syntax: [
      {
        label: 'Declaring and calling',
        code: `int add(int a, int b) {
    return a + b;
}

int main() {
    cout << add(2, 3);   // 5
}`,
      },
      {
        label: 'No return value',
        code: `void greet() {
    cout << "hi\\n";
}`,
      },
      {
        label: 'By value versus by reference',
        code: `void byValue(int x)  { x = 99; }   // caller unchanged
void byRef(int &x)   { x = 99; }   // caller changed`,
        caption: 'Pass big containers by reference (or const reference) to avoid copying them.',
      },
    ],
    basicExample: {
      title: 'A function that squares a number',
      prompt: 'Write a function that returns the square of an integer, and use it.',
      code: `#include <bits/stdc++.h>
using namespace std;

long long square(long long x) {
    return x * x;
}

int main() {
    long long n;
    cin >> n;
    cout << square(n) << "\\n";
    return 0;
}`,
      explanation:
        'square takes one long long and returns one long long. The name before the parameters is the return type, and every path through the body must return a value of that type. Using long long means the multiplication inside is safe for large n.',
      sampleInput: '12',
      sampleOutput: '144',
    },
    competitiveExample: {
      title: 'Count primes with a helper',
      prompt: 'Read n and count how many numbers from 2 to n are prime.',
      code: `#include <bits/stdc++.h>
using namespace std;

bool isPrime(int x) {
    if (x < 2) return false;
    for (int d = 2; (long long)d * d <= x; d++) {
        if (x % d == 0) return false;
    }
    return true;
}

int main() {
    int n;
    cin >> n;

    int count = 0;
    for (int i = 2; i <= n; i++) {
        if (isPrime(i)) count++;
    }

    cout << count << "\\n";
    return 0;
}`,
      explanation:
        'Naming the test isPrime keeps main() readable — it says exactly what it does. The helper returns as soon as it finds a divisor, and only checks up to sqrt(x) because a factor larger than the square root always pairs with a smaller one already tested.',
      sampleInput: '20',
      sampleOutput: '8',
    },
    commonMistakes: [
      {
        mistake: 'A non-void function with a path that returns nothing.',
        fix: 'Make sure every branch returns; a missing return gives an undefined value.',
      },
      {
        mistake: 'Expecting a function to modify its argument after passing by value.',
        fix: 'Take the parameter by reference (int &x) if the caller should see the change.',
      },
      {
        mistake: 'Passing a large vector by value inside a loop.',
        fix: 'Pass const vector<int> &a. Copying it each call can dominate the runtime.',
      },
      {
        mistake: 'Calling a function before it is declared.',
        fix: 'Define it above main(), or write a prototype first.',
      },
      {
        mistake: 'Recursion with no base case.',
        fix: 'Every recursive function needs a condition that returns without recursing, or it will overflow the stack.',
      },
    ],
    miniChallenge: {
      prompt:
        'Write a function that returns the number of digits in a positive integer, then print the digit count of the number you read.',
      sampleInput: '4071',
      sampleOutput: '4',
      hint: 'Repeatedly divide by 10 until the value reaches 0, counting the divisions. Integer division does the work for you.',
    },
  },

  {
    slug: 'arrays',
    aliases: ['arrays', 'array', 'static arrays', '2d arrays'],
    concept:
      'An array stores many values of the same type in a row, reached by index. Indices start at 0, so an array of size n has valid positions 0 through n-1. The size is fixed when the array is created.',
    whenToUse: [
      'Storing a list of values you must revisit — you cannot re-read standard input.',
      'Counting occurrences, where the value itself is the index (a frequency array).',
      'Grid problems, using a two-dimensional array.',
    ],
    syntax: [
      {
        label: 'Declaring',
        code: `int a[100];           // uninitialised
int b[5] = {1,2,3,4,5};
int c[100] = {};      // all zeros`,
      },
      {
        label: 'Reading and writing',
        code: `a[0] = 7;
cout << a[0];

for (int i = 0; i < n; i++) cin >> a[i];`,
      },
      {
        label: '2D arrays',
        code: `int grid[100][100];
grid[r][c] = 1;`,
      },
      {
        label: 'Global arrays are bigger',
        code: `int big[1000000];   // fine at global scope
int main() { }`,
        caption: 'Large arrays declared inside main() can overflow the stack. Declare them globally.',
      },
    ],
    basicExample: {
      title: 'Read n values and print them backwards',
      prompt: 'Read n and then n integers, then print them in reverse order.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;

    int a[1000];
    for (int i = 0; i < n; i++) cin >> a[i];

    for (int i = n - 1; i >= 0; i--) {
        cout << a[i] << " ";
    }
    cout << "\\n";
    return 0;
}`,
      explanation:
        'The values are stored first because output cannot begin until the last value has been read. The reverse loop starts at n-1 (the last valid index) and continues while i >= 0, stepping down with i--.',
      sampleInput: `4
10 20 30 40`,
      sampleOutput: '40 30 20 10',
    },
    competitiveExample: {
      title: 'Most frequent value with a counting array',
      prompt:
        'Read n values, each between 1 and 100, and print the value that appears most often. Ties may be broken arbitrarily.',
      code: `#include <bits/stdc++.h>
using namespace std;

int count[101];

int main() {
    int n;
    cin >> n;

    for (int i = 0; i < n; i++) {
        int x;
        cin >> x;
        count[x]++;
    }

    int best = 1;
    for (int v = 1; v <= 100; v++) {
        if (count[v] > count[best]) best = v;
    }

    cout << best << "\\n";
    return 0;
}`,
      explanation:
        'Because the values are small, the value itself can be the index: count[x]++ tallies each occurrence in one step. The array is global so it starts as all zeros, and it is sized 101 so index 100 is valid. This is O(n) rather than the O(n^2) of comparing every pair.',
      sampleInput: `6
3 7 3 1 3 7`,
      sampleOutput: '3',
    },
    commonMistakes: [
      {
        mistake: 'Reading or writing a[n] on an array of size n.',
        fix: 'The last valid index is n-1. Out-of-bounds access does not error — it silently corrupts memory.',
      },
      {
        mistake: 'Assuming a local array is zero-filled.',
        fix: 'Only global arrays and ones written as = {} start at zero.',
      },
      {
        mistake: 'Declaring int a[1000000] inside main().',
        fix: 'Declare very large arrays globally, or use a vector.',
      },
      {
        mistake: 'Sizing the array to exactly n when the statement allows n up to 10^5.',
        fix: 'Size arrays from the constraints, with a little room: a[100005].',
      },
      {
        mistake: 'Mixing up rows and columns in a 2D array.',
        fix: 'Fix one convention — grid[row][col] — and use it everywhere in the solution.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read n integers and print how many of them are strictly greater than the average of all of them.',
      sampleInput: `5
1 2 3 4 10`,
      sampleOutput: '1',
      hint: 'You need two passes: one to total the values, another to compare each against the average. Compare using sums rather than a divided average to avoid rounding trouble.',
    },
  },

  {
    slug: 'vector',
    aliases: ['vector', 'vectors', 'std::vector', 'dynamic array'],
    concept:
      'A vector is an array that can grow. It remembers its own size, can be resized at runtime, and is safe to pass around and return. In competitive C++ it is the default container unless there is a reason to use something else.',
    whenToUse: [
      'When the number of elements is only known while the program runs.',
      'When you need to append values one at a time.',
      'For 2D data whose dimensions come from the input.',
    ],
    syntax: [
      {
        label: 'Creating',
        code: `vector<int> a;              // empty
vector<int> b(n);           // n zeros
vector<int> c(n, -1);       // n copies of -1
vector<int> d = {1, 2, 3};`,
      },
      {
        label: 'Core operations',
        code: `a.push_back(5);
cout << a.size();
cout << a[0];
a.clear();
if (a.empty()) { }`,
      },
      {
        label: 'Iterating',
        code: `for (int i = 0; i < (int)a.size(); i++) cout << a[i];

for (int x : a) cout << x;`,
      },
      {
        label: '2D vector',
        code: `vector<vector<int>> g(n, vector<int>(m, 0));
g[i][j] = 5;`,
      },
    ],
    basicExample: {
      title: 'Collect values and report the size',
      prompt: 'Read numbers until end of input, store them, then print how many there were and the last one.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    vector<int> a;

    int x;
    while (cin >> x) {
        a.push_back(x);
    }

    cout << a.size() << "\\n";
    if (!a.empty()) cout << a.back() << "\\n";
    return 0;
}`,
      explanation:
        'The vector starts empty and push_back appends each value, growing as needed — no size has to be known in advance. size() reports the count and back() gives the last element; the empty() check avoids reading from a vector with nothing in it.',
      sampleInput: '4 8 15 16',
      sampleOutput: `4
16`,
    },
    competitiveExample: {
      title: 'Distinct values in sorted order',
      prompt: 'Read n values and print each distinct value once, in increasing order.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    cin >> n;

    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];

    sort(a.begin(), a.end());
    a.erase(unique(a.begin(), a.end()), a.end());

    for (int x : a) cout << x << " ";
    cout << "\\n";
    return 0;
}`,
      explanation:
        'vector<int> a(n) allocates exactly n slots so they can be filled by index. Sorting puts equal values next to each other; unique then shifts the duplicates to the back and returns where the useful data ends, and erase cuts them off. This sort-then-unique pair is a standard idiom worth memorising.',
      sampleInput: `6
5 1 5 2 1 9`,
      sampleOutput: '1 2 5 9',
    },
    commonMistakes: [
      {
        mistake: 'Using a[i] on an empty vector, expecting it to grow.',
        fix: 'Indexing never grows a vector. Use push_back, or size it up front with vector<int> a(n).',
      },
      {
        mistake: 'Comparing i < a.size() against a signed int and getting a warning or a wrong result.',
        fix: 'size() is unsigned. Cast it: i < (int)a.size().',
      },
      {
        mistake: 'Passing a vector by value into a function called many times.',
        fix: 'Take it as const vector<int> &a to avoid copying the whole thing.',
      },
      {
        mistake: 'Calling a.back() or a[0] without checking the vector is non-empty.',
        fix: 'Guard with if (!a.empty()).',
      },
      {
        mistake: 'Resizing inside a range-based for loop.',
        fix: 'Growing a vector while iterating it invalidates the iteration. Build a second vector instead.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read n values into a vector and print only the ones that appear at an even index (0, 2, 4, ...).',
      sampleInput: `5
10 20 30 40 50`,
      sampleOutput: '10 30 50',
      hint: 'Loop over the indices rather than the values, and test the index with i % 2 == 0.',
    },
  },

  {
    slug: 'string',
    aliases: ['string', 'strings', 'std::string', 'text'],
    concept:
      'A std::string holds text and behaves much like a vector of characters: it knows its length, can grow, and is indexed from 0. Characters are really small integers, which makes arithmetic on them a useful trick.',
    whenToUse: [
      'Any problem whose input is words, lines or sequences of letters.',
      'Checking properties of text: palindromes, prefixes, counts of a letter.',
      'When digits arrive as text and are easier to handle character by character.',
    ],
    syntax: [
      {
        label: 'Creating and reading',
        code: `string s;
cin >> s;            // one word, stops at whitespace
getline(cin, s);     // a whole line`,
      },
      {
        label: 'Core operations',
        code: `s.size();
s[0];
s += "abc";
s.substr(2, 3);      // 3 chars starting at index 2
s.find("ab");        // index, or string::npos`,
      },
      {
        label: 'Character arithmetic',
        code: `char c = 'c';
int pos = c - 'a';        // 2
char up = c - 'a' + 'A';  // 'C'
int digit = '7' - '0';    // 7`,
      },
    ],
    basicExample: {
      title: 'Count the vowels in a word',
      prompt: 'Read one word and print how many of its letters are vowels.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    cin >> s;

    int count = 0;
    for (char c : s) {
        if (c=='a' || c=='e' || c=='i' || c=='o' || c=='u') count++;
    }

    cout << count << "\\n";
    return 0;
}`,
      explanation:
        'cin >> s reads a single word, stopping at the first space. The range-based for visits each character in turn, and the chain of || is true when the character matches any vowel.',
      sampleInput: 'programming',
      sampleOutput: '3',
    },
    competitiveExample: {
      title: 'Palindrome check',
      prompt: 'Read a string and print YES if it reads the same forwards and backwards, otherwise NO.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    string s;
    cin >> s;

    int i = 0, j = (int)s.size() - 1;
    bool ok = true;
    while (i < j) {
        if (s[i] != s[j]) { ok = false; break; }
        i++;
        j--;
    }

    cout << (ok ? "YES" : "NO") << "\\n";
    return 0;
}`,
      explanation:
        'Two indices walk towards each other from both ends, comparing the characters they meet. As soon as a pair differs the answer is settled, so the loop breaks early. The loop ends when i and j meet, which is correct for both odd and even lengths.',
      sampleInput: 'racecar',
      sampleOutput: 'YES',
    },
    commonMistakes: [
      {
        mistake: 'Using cin >> s and expecting to read a whole sentence.',
        fix: 'cin >> stops at whitespace. Use getline(cin, s) for a full line.',
      },
      {
        mistake: 'Calling getline right after cin >> n and getting an empty string.',
        fix: 'The newline from the previous read is still waiting. Call cin.ignore() first.',
      },
      {
        mistake: 'Comparing with == on a char literal in double quotes.',
        fix: "Single quotes for characters ('a'), double quotes for strings (\"a\").",
      },
      {
        mistake: 'Off-by-one with substr, expecting substr(l, r) to take a range.',
        fix: 'The second argument is a *length*, not an end index: substr(l, r - l + 1).',
      },
      {
        mistake: 'Building a string with s = s + c inside a big loop.',
        fix: 'Use s += c. Repeated concatenation that copies can become quadratic.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read a word and print it with every lowercase letter turned into its uppercase form.',
      sampleInput: 'geoi',
      sampleOutput: 'GEOI',
      hint: "A lowercase letter is converted by c - 'a' + 'A'. Only shift characters that are actually lowercase.",
    },
  },

  {
    slug: 'pair',
    aliases: ['pair', 'pairs', 'std::pair', 'tuples'],
    concept:
      'A pair bundles two values into one object, reached as .first and .second. Its real power in contests is that pairs compare and sort automatically: by first, and by second only when the firsts are equal.',
    whenToUse: [
      'Keeping two related values together — a coordinate, a (value, index) tag, an interval.',
      'Sorting by one key while carrying another along.',
      'Returning two things from a function without defining a struct.',
    ],
    syntax: [
      {
        label: 'Creating',
        code: `pair<int,int> p = {3, 4};
pair<int,string> q = make_pair(1, "abc");

cout << p.first << " " << p.second;`,
      },
      {
        label: 'Vector of pairs',
        code: `vector<pair<int,int>> v;
v.push_back({5, 1});
v.push_back({2, 9});
sort(v.begin(), v.end());   // by first, then second`,
      },
      {
        label: 'Sorting by the second element',
        code: `sort(v.begin(), v.end(), [](auto a, auto b) {
    return a.second < b.second;
});`,
      },
    ],
    basicExample: {
      title: 'Store and print a point',
      prompt: 'Read two integers as a coordinate and print them back.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    pair<int,int> p;
    cin >> p.first >> p.second;

    cout << p.first << " " << p.second << "\\n";
    return 0;
}`,
      explanation:
        'The two halves of a pair are ordinary variables named .first and .second, so they can be read into directly. The type pair<int,int> says both halves are integers.',
      sampleInput: '3 7',
      sampleOutput: '3 7',
    },
    competitiveExample: {
      title: 'Which original position holds the largest value?',
      prompt:
        'Read n values and print the 1-based position of the largest, sorting rather than scanning.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;

    vector<pair<int,int>> a(n);
    for (int i = 0; i < n; i++) {
        cin >> a[i].first;
        a[i].second = i + 1;      // remember where it came from
    }

    sort(a.begin(), a.end());

    cout << a[n - 1].second << "\\n";
    return 0;
}`,
      explanation:
        'Pairing each value with its original index means sorting cannot lose track of where a number started. Because pairs sort by .first, the largest value ends up last, and its .second still holds the position it had before the sort. This (value, index) trick appears constantly in contests.',
      sampleInput: `5
10 50 20 40 30`,
      sampleOutput: '2',
    },
    commonMistakes: [
      {
        mistake: 'Expecting sort to order by .second.',
        fix: 'The default order is by .first. Supply a comparator, or store the key you want to sort by first.',
      },
      {
        mistake: 'Writing p.first() with parentheses.',
        fix: 'first and second are data members, not functions — no parentheses.',
      },
      {
        mistake: 'Storing the index as 0-based and printing it where 1-based was required.',
        fix: 'Decide once, and add the +1 at the point where you store it.',
      },
      {
        mistake: 'Reaching for pair when three values are needed.',
        fix: 'Use a struct or a tuple; nested pairs get unreadable fast.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read n pairs of integers and print them sorted by their second value, smallest first.',
      sampleInput: `3
5 9
1 3
7 6`,
      sampleOutput: `1 3
7 6
5 9`,
      hint: 'Either pass a custom comparator to sort, or store each pair with the value you want to sort by placed in .first.',
    },
  },

  {
    slug: 'stl-basics',
    aliases: ['stl basics', 'stl', 'standard library', 'containers', 'algorithms'],
    concept:
      'The Standard Template Library gives you sorting, searching, sets and maps already written and already fast. Knowing which tool to reach for is worth more in a contest than being able to implement any of them.',
    whenToUse: [
      'Always prefer sort over writing your own — it is O(n log n) and correct.',
      'set when you need distinct values kept in order; map for key-to-value lookups.',
      'lower_bound to find a position in sorted data without scanning.',
    ],
    syntax: [
      {
        label: 'Algorithms',
        code: `sort(a.begin(), a.end());
reverse(a.begin(), a.end());
int mx = *max_element(a.begin(), a.end());
long long s = accumulate(a.begin(), a.end(), 0LL);`,
      },
      {
        label: 'set — distinct and sorted',
        code: `set<int> s;
s.insert(5);
if (s.count(5)) { }
s.erase(5);
cout << s.size();`,
      },
      {
        label: 'map — key to value',
        code: `map<string,int> freq;
freq["abc"]++;
for (auto [key, value] : freq) {
    cout << key << " " << value << "\\n";
}`,
      },
      {
        label: 'Binary search on sorted data',
        code: `int idx = lower_bound(a.begin(), a.end(), x) - a.begin();
bool found = binary_search(a.begin(), a.end(), x);`,
      },
    ],
    basicExample: {
      title: 'Sort and show the extremes',
      prompt: 'Read n values, print them sorted, then print the smallest and the largest.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    int n;
    cin >> n;

    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];

    sort(a.begin(), a.end());

    for (int x : a) cout << x << " ";
    cout << "\\n" << a[0] << " " << a[n-1] << "\\n";
    return 0;
}`,
      explanation:
        'sort takes the beginning and end of the range and orders it in place. Once sorted, the smallest value is at index 0 and the largest at n-1, so no separate scan is needed.',
      sampleInput: `5
4 1 9 2 7`,
      sampleOutput: `1 2 4 7 9
1 9`,
    },
    competitiveExample: {
      title: 'Count distinct words with a map',
      prompt: 'Read n words and print how many distinct words appeared, then the count of the most common one.',
      code: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    int n;
    cin >> n;

    map<string,int> freq;
    for (int i = 0; i < n; i++) {
        string w;
        cin >> w;
        freq[w]++;
    }

    int best = 0;
    for (auto [word, count] : freq) {
        best = max(best, count);
    }

    cout << freq.size() << "\\n" << best << "\\n";
    return 0;
}`,
      explanation:
        'freq[w]++ works even for a word never seen before: a missing key is created with value 0 first. The map keeps one entry per distinct word, so its size() is the distinct count. Each operation is O(log n), giving O(n log n) overall.',
      sampleInput: `5
apple pear apple fig apple`,
      sampleOutput: `3
3`,
    },
    commonMistakes: [
      {
        mistake: 'Calling binary_search or lower_bound on unsorted data.',
        fix: 'Both require sorted input, and give silently wrong answers otherwise.',
      },
      {
        mistake: 'Testing membership with map[key] and accidentally inserting it.',
        fix: 'Reading a missing key with [] creates it. Use .count(key) or .find(key) to test.',
      },
      {
        mistake: 'accumulate(a.begin(), a.end(), 0) overflowing.',
        fix: 'The initial value fixes the type. Pass 0LL to accumulate into a long long.',
      },
      {
        mistake: 'Using a set when duplicates matter.',
        fix: 'A set silently drops repeats. Use a multiset or a vector if counts matter.',
      },
      {
        mistake: 'Dereferencing max_element on an empty container.',
        fix: 'It returns end() when the range is empty — check first.',
      },
    ],
    miniChallenge: {
      prompt:
        'Read n integers and print how many distinct values there are, using a single STL container.',
      sampleInput: `6
3 1 3 7 1 3`,
      sampleOutput: '3',
      hint: 'A set refuses duplicates by design. Insert everything, then ask it for its size.',
    },
  },
];
