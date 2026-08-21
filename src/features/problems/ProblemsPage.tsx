/**
 * Problem tracker.
 *
 * Filtering happens in memory over the full problem list. That is the right
 * call at this scale (thousands of rows at most, all already in the live
 * query) and it keeps every filter combination instant with no index design.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Select,
  Stat,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useProblems, useTopics } from '@/state/queries';
import { problemsRepo } from '@/db/repositories';
import { ProblemForm } from './ProblemForm';
import { TimerControl } from './TimerControl';
import { ResultMix } from '@/components/charts/Charts';
import { computeResultBreakdown } from '@/analytics/stats';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  PROBLEM_RESULTS,
  PROBLEM_RESULT_LABELS,
  type Problem,
  type ProblemResult,
} from '@/domain/types';
import { formatDateMedium, todayKey } from '@/lib/date';
import { formatDuration } from '@/lib/time';

const RESULT_TONE: Record<ProblemResult, 'positive' | 'info' | 'violet' | 'neutral' | 'warning'> = {
  solved_independently: 'positive',
  solved_with_hint: 'info',
  solved_after_editorial: 'violet',
  unsolved: 'neutral',
  retry_later: 'warning',
};

type DateFilter = 'all' | 'today' | 'week' | 'month';

interface Filters {
  query: string;
  topicId: string;
  difficulty: string;
  source: string;
  result: string;
  date: DateFilter;
  revision: 'all' | 'flagged' | 'done';
}

const EMPTY_FILTERS: Filters = {
  query: '',
  topicId: 'all',
  difficulty: 'all',
  source: 'all',
  result: 'all',
  date: 'all',
  revision: 'all',
};

function withinDateFilter(problem: Problem, filter: DateFilter): boolean {
  if (filter === 'all') return true;
  const today = todayKey();
  if (filter === 'today') return problem.dateAttempted === today;
  const days = filter === 'week' ? 7 : 30;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days + 1);
  const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;
  return problem.dateAttempted >= cutoffKey;
}

export function ProblemsPage() {
  const problems = useProblems();
  const topics = useTopics();
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [editing, setEditing] = useState<Problem | null>(null);
  const [creating, setCreating] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(searchParams.get('focus'));

  const sources = useMemo(
    () => [...new Set(problems.map((p) => p.source.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [problems],
  );

  const filtered = useMemo(() => {
    const query = filters.query.trim().toLowerCase();
    return problems.filter((problem) => {
      if (filters.topicId !== 'all' && (problem.topicId ?? '') !== filters.topicId) return false;
      if (filters.difficulty !== 'all' && problem.difficulty !== filters.difficulty) return false;
      if (filters.source !== 'all' && problem.source.trim() !== filters.source) return false;
      if (filters.result !== 'all' && problem.result !== filters.result) return false;
      if (!withinDateFilter(problem, filters.date)) return false;
      if (filters.revision === 'flagged' && !(problem.needsRevision && problem.revisionDoneAt === null)) return false;
      if (filters.revision === 'done' && problem.revisionDoneAt === null) return false;
      if (query) {
        const haystack = `${problem.title} ${problem.source} ${problem.subtopic} ${problem.notes} ${problem.lesson} ${problem.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [problems, filters]);

  const breakdown = useMemo(() => computeResultBreakdown(filtered), [filtered]);
  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== 'query' && value !== 'all',
  ).length;

  const topicName = (id: string | null) => topics.find((t) => t.id === id)?.name ?? null;

  const remove = async (problem: Problem) => {
    const ok = await confirm({
      title: 'Delete this problem?',
      message: (
        <>
          <span className="font-medium text-text">{problem.title}</span> and its recorded time will be
          removed permanently. Mistake Book entries that reference it are kept.
        </>
      ),
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    await problemsRepo.remove(problem.id);
    toast('Problem deleted');
  };

  const toggleRevision = async (problem: Problem) => {
    if (problem.needsRevision && problem.revisionDoneAt === null) {
      await problemsRepo.markRevised(problem.id);
      toast('Marked as revised');
    } else {
      await problemsRepo.toggleRevision(problem.id, true);
      toast('Flagged for revision');
    }
  };

  const setFocus = (id: string | null) => {
    setExpandedId(id);
    const next = new URLSearchParams(searchParams);
    if (id) next.set('focus', id);
    else next.delete('focus');
    setSearchParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Problems"
        description={
          problems.length
            ? `${filtered.length} of ${problems.length} problem${problems.length === 1 ? '' : 's'}`
            : 'Every problem you attempt, with the result and the lesson.'
        }
        actions={
          <>
            <Button
              variant={showFilters || activeFilterCount ? 'secondary' : 'ghost'}
              icon="filter"
              onClick={() => setShowFilters((v) => !v)}
            >
              Filters
              {activeFilterCount > 0 && (
                <Badge tone="accent" className="ml-1">
                  {activeFilterCount}
                </Badge>
              )}
            </Button>
            <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
              Add problem
            </Button>
          </>
        }
        toolbar={
          <div className="space-y-3">
            <div className="relative">
              <Icon name="search" size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-dim" />
              <Input
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                placeholder="Search titles, notes and lessons…"
                className="pl-9"
              />
            </div>

            {showFilters && (
              <Card className="animate-in p-3.5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Topic">
                    <Select
                      value={filters.topicId}
                      onChange={(e) => setFilters((f) => ({ ...f, topicId: e.target.value }))}
                    >
                      <option value="all">All topics</option>
                      {topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Difficulty">
                    <Select
                      value={filters.difficulty}
                      onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
                    >
                      <option value="all">All difficulties</option>
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>
                          {DIFFICULTY_LABELS[d]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Source">
                    <Select
                      value={filters.source}
                      onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value }))}
                    >
                      <option value="all">All sources</option>
                      {sources.map((source) => (
                        <option key={source} value={source}>
                          {source}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Result">
                    <Select
                      value={filters.result}
                      onChange={(e) => setFilters((f) => ({ ...f, result: e.target.value }))}
                    >
                      <option value="all">All results</option>
                      {PROBLEM_RESULTS.map((result) => (
                        <option key={result} value={result}>
                          {PROBLEM_RESULT_LABELS[result]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Date">
                    <Select
                      value={filters.date}
                      onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value as DateFilter }))}
                    >
                      <option value="all">Any time</option>
                      <option value="today">Today</option>
                      <option value="week">Last 7 days</option>
                      <option value="month">Last 30 days</option>
                    </Select>
                  </Field>
                  <Field label="Revision">
                    <Select
                      value={filters.revision}
                      onChange={(e) => setFilters((f) => ({ ...f, revision: e.target.value as Filters['revision'] }))}
                    >
                      <option value="all">Any</option>
                      <option value="flagged">Needs revision</option>
                      <option value="done">Already revised</option>
                    </Select>
                  </Field>
                </div>
                {activeFilterCount > 0 && (
                  <div className="mt-3 flex justify-end">
                    <Button size="sm" variant="ghost" icon="x" onClick={() => setFilters(EMPTY_FILTERS)}>
                      Clear filters
                    </Button>
                  </div>
                )}
              </Card>
            )}
          </div>
        }
      />

      {filtered.length > 0 && (
        <Card className="mb-4 p-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Attempted" value={breakdown.attempted} />
              <Stat label="Solved alone" value={breakdown.solvedIndependently} tone="accent" />
              <Stat
                label="Independent rate"
                value={breakdown.independentRate === null ? '—' : `${Math.round(breakdown.independentRate * 100)}%`}
              />
              <Stat
                label="Time tracked"
                value={formatDuration(filtered.reduce((sum, p) => sum + p.timeSpentSeconds, 0))}
              />
            </div>
          </div>
          <div className="mt-4">
            <ResultMix results={breakdown} />
          </div>
        </Card>
      )}

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon="list"
            title={problems.length ? 'No problems match these filters' : 'No problems recorded yet'}
            description={
              problems.length
                ? 'Try clearing a filter, or widen the date range.'
                : 'Add the first problem you attempt. Recording the result honestly — including the unsolved ones — is what makes the analytics worth reading.'
            }
            action={
              problems.length ? (
                <Button variant="secondary" onClick={() => setFilters(EMPTY_FILTERS)}>
                  Clear filters
                </Button>
              ) : (
                <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                  Add your first problem
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((problem) => {
            const expanded = expandedId === problem.id;
            const topic = topicName(problem.topicId);
            return (
              <Card key={problem.id} className={expanded ? 'border-border-strong' : ''}>
                <div className="flex items-start gap-3 p-3.5 sm:p-4">
                  <button
                    type="button"
                    onClick={() => setFocus(expanded ? null : problem.id)}
                    className="min-w-0 flex-1 text-left"
                    aria-expanded={expanded}
                  >
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate text-[15px] font-medium text-text">{problem.title}</span>
                      {problem.needsRevision && problem.revisionDoneAt === null && (
                        <Badge tone="warning" icon="bookmark">
                          Revise
                        </Badge>
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-dim">
                      <Badge tone={RESULT_TONE[problem.result]}>{PROBLEM_RESULT_LABELS[problem.result]}</Badge>
                      {problem.source && <span>{problem.source}</span>}
                      {topic && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{topic}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{DIFFICULTY_LABELS[problem.difficulty]}</span>
                      {problem.timeSpentSeconds > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="nums">{formatDuration(problem.timeSpentSeconds)}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatDateMedium(problem.dateAttempted)}</span>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <TimerControl
                      target={{
                        kind: 'problem',
                        label: problem.title,
                        problemId: problem.id,
                        topicId: problem.topicId,
                      }}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={expanded ? 'chevronUp' : 'chevronDown'}
                      iconOnly
                      aria-label={expanded ? 'Collapse' : 'Expand'}
                      onClick={() => setFocus(expanded ? null : problem.id)}
                    />
                  </div>
                </div>

                {expanded && (
                  <div className="animate-in border-t border-border px-3.5 py-3.5 sm:px-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-3">
                        {problem.lesson && (
                          <div>
                            <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">
                              Lesson learned
                            </p>
                            <p className="mt-1 text-sm text-text">{problem.lesson}</p>
                          </div>
                        )}
                        {problem.notes && (
                          <div>
                            <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">Notes</p>
                            <p className="mt-1 text-sm whitespace-pre-wrap text-muted">{problem.notes}</p>
                          </div>
                        )}
                        {!problem.lesson && !problem.notes && (
                          <p className="text-sm text-dim">
                            No notes yet. Writing one sentence about what this problem taught you is the
                            highest-value thing you can do here.
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2">
                        <Stat label="Attempts" value={problem.attempts} />
                        <Stat label="Wrong answers" value={problem.wrongAnswers} />
                        <Stat label="TLE" value={problem.timeLimitExceeded} />
                        <Stat label="Impl. bugs" value={problem.implementationMistakes} />
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditing(problem)}>
                        Edit
                      </Button>
                      {problem.url && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon="external"
                          onClick={() => window.open(problem.url, '_blank', 'noopener,noreferrer')}
                        >
                          Open problem
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={problem.needsRevision && problem.revisionDoneAt === null ? 'check' : 'bookmark'}
                        onClick={() => void toggleRevision(problem)}
                      >
                        {problem.needsRevision && problem.revisionDoneAt === null
                          ? 'Mark revised'
                          : 'Flag for revision'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon="trash"
                        className="ml-auto text-dim hover:text-negative"
                        onClick={() => void remove(problem)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <ProblemForm open={creating} onClose={() => setCreating(false)} topics={topics} />
      <ProblemForm
        open={editing !== null}
        onClose={() => setEditing(null)}
        problem={editing}
        topics={topics}
      />
    </>
  );
}
