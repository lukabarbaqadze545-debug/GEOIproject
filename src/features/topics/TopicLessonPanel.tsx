/**
 * Lesson renderer for the Topics page.
 *
 * Holds no educational prose of its own — every string comes from
 * `@/domain/lessons`. That split is deliberate: adding Binary search, Prefix
 * sums, BFS, DFS, Greedy or DP later means appending one object to the content
 * files, with no change here.
 *
 * Visually this stays inside the existing topic card: same surfaces, same
 * borders, same type scale. Code is the one element given its own treatment,
 * because unreadable code examples defeat the point.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';
import { Badge } from '@/components/ui/primitives';
import { PROBLEM_RESULT_LABELS, type Problem } from '@/domain/types';
import { formatDateShort } from '@/lib/date';
import type { CodeExample, LessonExample, TopicLesson } from '@/domain/lessons';

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

function SectionHeading({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <h4 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-dim uppercase">
      <Icon name={icon as never} size={12} />
      {children}
    </h4>
  );
}

/**
 * A code sample. `overflow-x-auto` on the wrapper is what keeps a long line
 * from widening the whole page on a phone.
 */
function CodeBlock({ code, label, caption }: CodeExample) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-bg">
      {label && (
        <div className="border-b border-border bg-surface-2 px-3 py-1.5 text-[11px] font-medium text-muted">
          {label}
        </div>
      )}
      <div className="overflow-x-auto">
        <pre className="px-3 py-2.5 text-[12.5px] leading-relaxed">
          <code className="font-mono text-text">{code}</code>
        </pre>
      </div>
      {caption && (
        <div className="border-t border-border px-3 py-1.5 text-xs text-dim">{caption}</div>
      )}
    </div>
  );
}

/** Sample input/output, shown side by side where there is room. */
function SampleIO({ input, output }: { input?: string; output?: string }) {
  if (!input && !output) return null;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {input !== undefined && (
        <div>
          <p className="mb-1 text-[11px] font-medium text-dim">შეყვანა</p>
          <pre className="overflow-x-auto rounded-md border border-border bg-bg px-2.5 py-1.5 font-mono text-[12.5px] text-muted">
            {input}
          </pre>
        </div>
      )}
      {output !== undefined && (
        <div>
          <p className="mb-1 text-[11px] font-medium text-dim">გამოტანა</p>
          <pre className="overflow-x-auto rounded-md border border-border bg-bg px-2.5 py-1.5 font-mono text-[12.5px] text-muted">
            {output}
          </pre>
        </div>
      )}
    </div>
  );
}

function WorkedExample({ example, tone }: { example: LessonExample; tone: 'accent' | 'violet' }) {
  return (
    <div className="space-y-2.5">
      <div>
        <p className={`text-sm font-medium ${tone === 'accent' ? 'text-accent' : 'text-violet'}`}>
          {example.title}
        </p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{example.prompt}</p>
      </div>
      <CodeBlock code={example.code} />
      <SampleIO input={example.sampleInput} output={example.sampleOutput} />
      <p className="flex items-start gap-1.5 text-[13px] leading-relaxed text-muted">
        <Icon name="info" size={13} className="mt-0.5 shrink-0 text-dim" />
        <span>{example.explanation}</span>
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mini challenge                                                      */
/* ------------------------------------------------------------------ */

function MiniChallenge({ challenge }: { challenge: NonNullable<TopicLesson['miniChallenge']> }) {
  const [showHint, setShowHint] = useState(false);

  return (
    <div className="rounded-lg border border-violet/30 bg-violet/5 p-3">
      <p className="text-[13px] leading-relaxed text-text">{challenge.prompt}</p>

      <div className="mt-2.5">
        <SampleIO input={challenge.sampleInput} output={challenge.sampleOutput} />
      </div>

      <div className="mt-3">
        {showHint ? (
          <p className="flex items-start gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 py-2 text-[13px] leading-relaxed text-muted">
            <Icon name="sparkles" size={13} className="mt-0.5 shrink-0 text-violet" />
            <span>{challenge.hint}</span>
          </p>
        ) : (
          <button
            type="button"
            onClick={() => setShowHint(true)}
            className="rounded-md border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-border-strong hover:text-text"
          >
            მინიშნების ნახვა
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Related problems                                                    */
/* ------------------------------------------------------------------ */

/**
 * Problems already tagged with this topic. Nothing is duplicated into the
 * lesson content — this reads the user's own records.
 */
function RelatedProblems({ problems }: { problems: Problem[] }) {
  if (problems.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-[13px] text-dim">
        ამ თემაზე ჯერ არცერთი ამოცანა არ არის მონიშნული. დაამატე ერთი ამოცანების გვერდიდან და აქ
        გამოჩნდება.
      </p>
    );
  }

  return (
    <ul className="space-y-1.5">
      {problems.map((problem) => (
        <li
          key={problem.id}
          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2"
        >
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-text">
              {problem.url ? (
                <a
                  href={problem.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-accent hover:underline"
                >
                  {problem.title || 'უსათაურო ამოცანა'}
                </a>
              ) : (
                problem.title || 'უსათაურო ამოცანა'
              )}
            </p>
            <p className="mt-0.5 truncate text-xs text-dim">
              {problem.source && <>{problem.source} · </>}
              {formatDateShort(problem.dateAttempted)}
            </p>
          </div>
          <Badge
            tone={
              problem.result === 'solved_independently'
                ? 'positive'
                : problem.result === 'unsolved'
                  ? 'negative'
                  : 'neutral'
            }
          >
            {PROBLEM_RESULT_LABELS[problem.result]}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

export interface TopicLessonPanelProps {
  lesson: TopicLesson;
  /** The user's own problems already tagged with this topic. */
  problems: Problem[];
}

export function TopicLessonPanel({ lesson, problems }: TopicLessonPanelProps) {
  return (
    <div className="space-y-5">
      {/* 1 — Concept */}
      <section className="space-y-1.5">
        <SectionHeading icon="book">რას ნიშნავს</SectionHeading>
        <p className="text-[13px] leading-relaxed text-muted">{lesson.concept}</p>
      </section>

      {/* 2 — When to use it */}
      <section className="space-y-1.5">
        <SectionHeading icon="target">როდის ვიყენებთ</SectionHeading>
        <ul className="space-y-1">
          {lesson.whenToUse.map((item) => (
            <li key={item} className="flex items-start gap-1.5 text-[13px] leading-relaxed text-muted">
              <Icon name="chevronRight" size={13} className="mt-0.5 shrink-0 text-dim" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* 3 — Syntax */}
      {lesson.syntax.length > 0 && (
        <section className="space-y-2">
          <SectionHeading icon="code">სინტაქსი და ძირითადი მოქმედებები</SectionHeading>
          <div className="space-y-2">
            {lesson.syntax.map((snippet, i) => (
              <CodeBlock key={snippet.label ?? i} {...snippet} />
            ))}
          </div>
        </section>
      )}

      {/* 4 — Basic example */}
      <section className="space-y-2">
        <SectionHeading icon="play">მარტივი მაგალითი</SectionHeading>
        <WorkedExample example={lesson.basicExample} tone="accent" />
      </section>

      {/* 5 — Competitive example */}
      {lesson.competitiveExample && (
        <section className="space-y-2">
          <SectionHeading icon="trophy">ოლიმპიადის მაგალითი</SectionHeading>
          <WorkedExample example={lesson.competitiveExample} tone="violet" />
        </section>
      )}

      {/* 6 — Common mistakes */}
      {lesson.commonMistakes.length > 0 && (
        <section className="space-y-2">
          <SectionHeading icon="alert">ხშირი შეცდომები</SectionHeading>
          <ul className="space-y-1.5">
            {lesson.commonMistakes.map((item) => (
              <li
                key={item.mistake}
                className="rounded-lg border border-warning/25 bg-warning-soft/30 px-3 py-2"
              >
                <p className="flex items-start gap-1.5 text-[13px] leading-relaxed text-text">
                  <Icon name="x" size={13} className="mt-0.5 shrink-0 text-warning" />
                  <span>{item.mistake}</span>
                </p>
                <p className="mt-1 flex items-start gap-1.5 text-[13px] leading-relaxed text-muted">
                  <Icon name="check" size={13} className="mt-0.5 shrink-0 text-positive" />
                  <span>{item.fix}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 7 — Mini challenge */}
      {lesson.miniChallenge && (
        <section className="space-y-2">
          <SectionHeading icon="flame">პატარა სავარჯიშო</SectionHeading>
          <MiniChallenge challenge={lesson.miniChallenge} />
        </section>
      )}

      {/* 8 — Related problems, from the user's own records */}
      <section className="space-y-2">
        <SectionHeading icon="list">
          დაკავშირებული ამოცანები{problems.length > 0 && ` (${problems.length})`}
        </SectionHeading>
        <RelatedProblems problems={problems} />
        {problems.length > 0 && (
          <Link
            to="/problems"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted transition-colors hover:text-accent"
          >
            ამოცანების გვერდი
            <Icon name="arrowRight" size={12} />
          </Link>
        )}
      </section>
    </div>
  );
}
