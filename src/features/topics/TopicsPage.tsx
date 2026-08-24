/**
 * Curriculum.
 *
 * Status is always set by the user — the app never promotes a topic to
 * "Strong" because time was spent on it. What it does do is show the evidence
 * beside the claim, so an over-optimistic status is obvious at a glance.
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
  Segmented,
  Select,
  Stat,
  Textarea,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useAnalyticsCorpus } from '@/state/queries';
import { topicsRepo } from '@/db/repositories';
import { makeTopic } from '@/domain/factories';
import { averageSolveSeconds, computeTopicUsage } from '@/analytics/stats';
import {
  TOPIC_STATUSES,
  TOPIC_STATUS_LABELS,
  type Topic,
  type TopicStatus,
} from '@/domain/types';
import { formatDateMedium } from '@/lib/date';
import { formatDuration, formatPercent } from '@/lib/time';
import { lessonForTopic } from '@/domain/lessons';
import { TopicLessonPanel } from './TopicLessonPanel';
import type { BadgeTone } from '@/components/ui/primitives';

const STATUS_TONE: Record<TopicStatus, BadgeTone> = {
  not_started: 'neutral',
  learning: 'info',
  practicing: 'violet',
  comfortable: 'accent',
  strong: 'positive',
  needs_review: 'warning',
};

export function TopicsPage() {
  const corpus = useAnalyticsCorpus();
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();
  const [editing, setEditing] = useState<Topic | null>(null);
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | TopicStatus>('all');
  // Which half of an expanded topic is showing. Lesson first: the page is for
  // learning, and the numbers are only meaningful once there is history.
  const [panelView, setPanelView] = useState<'lesson' | 'progress'>('lesson');
  const expandedId = searchParams.get('focus');

  // Usage over all time — the topic page is about the whole history, not a week.
  const usage = useMemo(
    () => computeTopicUsage(corpus.topics, corpus.problems, corpus.sessions, corpus.mistakes),
    [corpus],
  );
  const usageById = useMemo(() => new Map(usage.map((u) => [u.topicId, u])), [usage]);

  const solveTimeById = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const topic of corpus.topics) {
      map.set(topic.id, averageSolveSeconds(corpus.problems.filter((p) => p.topicId === topic.id)));
    }
    return map;
  }, [corpus.topics, corpus.problems]);

  const grouped = useMemo(() => {
    const filtered =
      statusFilter === 'all' ? corpus.topics : corpus.topics.filter((t) => t.status === statusFilter);
    return filtered.reduce<Record<string, Topic[]>>((acc, topic) => {
      (acc[topic.category] ??= []).push(topic);
      return acc;
    }, {});
  }, [corpus.topics, statusFilter]);

  const setFocus = (id: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('focus', id);
    else next.delete('focus');
    setSearchParams(next, { replace: true });
  };

  const removeTopic = async (topic: Topic) => {
    const linked = corpus.problems.filter((p) => p.topicId === topic.id).length;
    const ok = await confirm({
      title: `წავშალოთ „${topic.name}“?`,
      message:
        linked > 0
          ? `${linked} ამოცანა უკავშირდება ამ თემას. ისინი შენარჩუნდება, მაგრამ თემასთან კავშირს დაკარგავს.`
          : 'ამ თემას დაკავშირებული ამოცანები არ აქვს.',
      confirmLabel: 'წაშლა',
      tone: 'danger',
    });
    if (!ok) return;
    await topicsRepo.remove(topic.id);
    toast('თემა წაიშალა');
  };

  const setStatus = async (topic: Topic, status: TopicStatus) => {
    await topicsRepo.update(topic.id, { status });
  };

  return (
    <>
      <PageHeader
        title="თემები"
        description="შენი სასწავლო გეგმა. სტატუსს თავად ირჩევ — გვერდით მოცემული რიცხვები კი მტკიცებულებაა."
        actions={
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
            თემის დამატება
          </Button>
        }
        toolbar={
          <div className="scroll-x no-scrollbar -mx-1 flex gap-1.5 px-1 pb-1">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === 'all'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface-2 text-muted hover:text-text'
              }`}
            >
              ყველა ({corpus.topics.length})
            </button>
            {TOPIC_STATUSES.map((status) => {
              const count = corpus.topics.filter((t) => t.status === status).length;
              if (!count) return null;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    statusFilter === status
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border bg-surface-2 text-muted hover:text-text'
                  }`}
                >
                  {TOPIC_STATUS_LABELS[status]} ({count})
                </button>
              );
            })}
          </div>
        }
      />

      {Object.keys(grouped).length === 0 ? (
        <Card>
          <EmptyState
            icon="layers"
            title={corpus.topics.length ? 'ამ სტატუსით თემა არ არის' : 'თემები ჯერ არ არის'}
            description={
              corpus.topics.length
                ? 'სცადე სხვა სტატუსის ფილტრი.'
                : 'დაამატე თემები, რომლებზეც მუშაობ. საწყისი სასწავლო გეგმა ახალ ბაზაზე ავტომატურად ჩაიტვირთება.'
            }
            action={
              <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                თემის დამატება
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {Object.entries(grouped).map(([category, topics]) => (
            <div key={category}>
              <h2 className="mb-2.5 text-[11px] font-semibold tracking-wider text-dim uppercase">
                {category}
              </h2>
              <div className="space-y-2">
                {topics.map((topic) => {
                  const stats = usageById.get(topic.id);
                  const attempted = stats?.problems ?? 0;
                  const independent = stats?.solvedIndependently ?? 0;
                  const expanded = expandedId === topic.id;
                  const avgSolve = solveTimeById.get(topic.id) ?? null;
                  const lesson = lessonForTopic(topic);
                  // Read straight from the user's own records — lessons never
                  // carry their own copies of problems.
                  const topicProblems = corpus.problems.filter((p) => p.topicId === topic.id);

                  return (
                    <Card key={topic.id} className={expanded ? 'border-border-strong' : ''}>
                      <div className="flex items-center gap-3 p-3.5 sm:p-4">
                        <button
                          type="button"
                          onClick={() => setFocus(expanded ? null : topic.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[15px] font-medium text-text">{topic.name}</span>
                            <Badge tone={STATUS_TONE[topic.status]}>{TOPIC_STATUS_LABELS[topic.status]}</Badge>
                            {lesson && (
                              <Badge tone="info" icon="book">
                                გაკვეთილი
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-dim">
                            {attempted === 0 ? (
                              'ჯერ ამოცანები არ დაფიქსირებულა'
                            ) : (
                              <>
                                <span className="nums">{attempted}</span> attempted ·{' '}
                                <span className="nums">{independent}</span> solved alone (
                                {formatPercent(independent / attempted)})
                                {stats && stats.mistakes > 0 && (
                                  <>
                                    {' · '}
                                    <span className="nums">{stats.mistakes}</span> mistake
                                    {stats.mistakes === 1 ? '' : 's'}
                                  </>
                                )}
                              </>
                            )}
                          </p>
                        </button>

                        <Select
                          value={topic.status}
                          onChange={(e) => void setStatus(topic, e.target.value as TopicStatus)}
                          aria-label={`${topic.name} — სტატუსი`}
                          className="hidden !h-8 w-36 shrink-0 text-xs sm:block"
                        >
                          {TOPIC_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {TOPIC_STATUS_LABELS[status]}
                            </option>
                          ))}
                        </Select>

                        <Button
                          size="sm"
                          variant="ghost"
                          icon={expanded ? 'chevronUp' : 'chevronDown'}
                          iconOnly
                          aria-label={expanded ? 'ჩაკეცვა' : 'გაშლა'}
                          onClick={() => setFocus(expanded ? null : topic.id)}
                        />
                      </div>

                      {expanded && (
                        <div className="animate-in border-t border-border px-3.5 py-4 sm:px-4">
                          {lesson && (
                            <Segmented
                              size="sm"
                              className="mb-4"
                              ariaLabel={`View for ${topic.name}`}
                              value={panelView}
                              onChange={setPanelView}
                              options={[
                                { value: 'lesson', label: 'გაკვეთილი', icon: 'book' },
                                { value: 'progress', label: 'პროგრესი', icon: 'chart' },
                              ]}
                            />
                          )}

                          {lesson && panelView === 'lesson' ? (
                            <TopicLessonPanel lesson={lesson} problems={topicProblems} />
                          ) : (
                            <>
                            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                              <Stat label="ნაცადი" value={attempted} />
                              <Stat label="დამოუკიდებლად" value={independent} tone="accent" />
                              <Stat
                                label="საშ. ამოხსნის დრო"
                                value={avgSolve === null ? '—' : formatDuration(avgSolve)}
                              />
                              <Stat label="შეცდომები" value={stats?.mistakes ?? 0} />
                            </div>

                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                              <div>
                                <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">
                                  ფოკუსირებული დრო
                                </p>
                                <p className="nums mt-1 text-sm">{formatDuration(stats?.seconds ?? 0)}</p>
                              </div>
                              <div>
                                <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">
                                  ბოლო ვარჯიში
                                </p>
                                <p className="mt-1 text-sm">
                                  {topic.lastPracticedAt ? formatDateMedium(topic.lastPracticedAt) : '—'}
                                </p>
                              </div>
                            </div>

                            {topic.notes && (
                              <div className="mt-4">
                                <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">ჩანაწერები</p>
                                <p className="mt-1 text-sm whitespace-pre-wrap text-muted">{topic.notes}</p>
                              </div>
                            )}

                            {attempted > 0 && attempted < 4 && (
                              <p className="mt-4 flex items-start gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-dim">
                                <Icon name="info" size={13} className="mt-0.5 shrink-0" />
                                ოთხზე ნაკლები დაფიქსირებული ამოცანა — ჯერ არ არის საკმარისი ძლიერების შესაფასებლად.
                              </p>
                            )}
                            </>
                          )}

                          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                            <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditing(topic)}>
                              რედაქტირება
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              icon="trash"
                              className="ml-auto text-dim hover:text-negative"
                              onClick={() => void removeTopic(topic)}
                            >
                              წაშლა
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <TopicForm
        open={creating || editing !== null}
        topic={editing}
        categories={[...new Set(corpus.topics.map((t) => t.category))]}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
    </>
  );
}

function TopicForm({
  open,
  topic,
  categories,
  onClose,
}: {
  open: boolean;
  topic: Topic | null;
  categories: string[];
  onClose: () => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = useState<Topic>(() => topic ?? makeTopic());

  useMemo(() => {
    if (open) setDraft(topic ?? makeTopic({ category: categories[0] ?? 'ზოგადი' }));
  }, [open, topic]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!draft.name.trim()) {
      toast('სახელი აუცილებელია', { tone: 'error' });
      return;
    }
    const order = topic ? draft.order : await topicsRepo.nextOrder(draft.category.trim() || 'ზოგადი');
    await topicsRepo.put({
      ...draft,
      name: draft.name.trim(),
      category: draft.category.trim() || 'ზოგადი',
      order,
    });
    toast(topic ? 'თემა განახლდა' : 'თემა დაემატა');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={topic ? 'თემის რედაქტირება' : 'თემის დამატება'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            გაუქმება
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            {topic ? 'ცვლილებების შენახვა' : 'თემის დამატება'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="სახელი" required>
          <Input
            value={draft.name}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            placeholder="მაგ. ორობითი ძებნა"
            autoFocus
          />
        </Field>
        <Field label="კატეგორია" hint="აჯგუფებს თემებს სასწავლო გეგმის გვერდზე.">
          <Input
            value={draft.category}
            onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
            list="topic-categories"
            placeholder="C++"
          />
          <datalist id="topic-categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </Field>
        <Field label="სტატუსი">
          <Select
            value={draft.status}
            onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value as TopicStatus }))}
          >
            {TOPIC_STATUSES.map((status) => (
              <option key={status} value={status}>
                {TOPIC_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="ჩანაწერები" hint="რას მოიცავს ეს თემა და რა უნდა გვახსოვდეს მასზე.">
          <Textarea
            rows={4}
            value={draft.notes}
            onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
          />
        </Field>
      </div>
    </Modal>
  );
}
