/**
 * Mistake Book.
 *
 * Two halves: the pattern (which categories keep recurring) and the log (the
 * individual entries). Recurrence is computed, not asserted — a category needs
 * at least three entries before it is called a weakness.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  Segmented,
  Select,
  Stat,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useAnalyticsCorpus } from '@/state/queries';
import { mistakesRepo } from '@/db/repositories';
import { MistakeForm } from './MistakeForm';
import { BarList } from '@/components/charts/Charts';
import { computeMistakeCounts, recurringMistakes } from '@/analytics/stats';
import {
  MISTAKE_CATEGORIES,
  MISTAKE_CATEGORY_LABELS,
  SEVERITY_LABELS,
  type Mistake,
  type MistakeCategory,
  type Severity,
} from '@/domain/types';
import { addDays, formatDateMedium, todayKey } from '@/lib/date';
import type { BadgeTone } from '@/components/ui/primitives';

const SEVERITY_TONE: Record<Severity, BadgeTone> = {
  low: 'neutral',
  medium: 'warning',
  high: 'negative',
};

type Scope = 'all' | '30d' | '7d';

export function MistakesPage() {
  const corpus = useAnalyticsCorpus();
  const toast = useToast();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useSearchParams();

  const [scope, setScope] = useState<Scope>('all');
  const [category, setCategory] = useState<'all' | MistakeCategory>('all');
  const [resolution, setResolution] = useState<'all' | 'open' | 'resolved'>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Mistake | null>(null);
  const [creating, setCreating] = useState(false);
  const expandedId = searchParams.get('focus');

  const scoped = useMemo(() => {
    if (scope === 'all') return corpus.mistakes;
    const cutoff = addDays(todayKey(), scope === '7d' ? -6 : -29);
    return corpus.mistakes.filter((m) => m.date >= cutoff);
  }, [corpus.mistakes, scope]);

  const counts = useMemo(() => computeMistakeCounts(scoped), [scoped]);
  const recurring = useMemo(() => recurringMistakes(counts), [counts]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return scoped.filter((mistake) => {
      if (category !== 'all' && mistake.category !== category) return false;
      if (resolution === 'open' && mistake.resolved) return false;
      if (resolution === 'resolved' && !mistake.resolved) return false;
      if (needle) {
        const haystack =
          `${mistake.description} ${mistake.cause} ${mistake.correction} ${mistake.prevention} ${MISTAKE_CATEGORY_LABELS[mistake.category]}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [scoped, category, resolution, query]);

  const topicName = (id: string | null) => corpus.topics.find((t) => t.id === id)?.name ?? null;
  const problemTitle = (id: string | null) => corpus.problems.find((p) => p.id === id)?.title ?? null;

  const setFocus = (id: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('focus', id);
    else next.delete('focus');
    setSearchParams(next, { replace: true });
  };

  const remove = async (mistake: Mistake) => {
    const ok = await confirm({
      title: 'წავშალოთ ეს ჩანაწერი?',
      message: mistake.description,
      confirmLabel: 'წაშლა',
      tone: 'danger',
    });
    if (!ok) return;
    await mistakesRepo.remove(mistake.id);
    toast('ჩანაწერი წაიშალა');
  };

  return (
    <>
      <PageHeader
        title="შეცდომების ჟურნალი"
        description="ყოველი შეცდომა, დაკატეგორიებული — რომ კანონზომიერება დაინახო, სანამ ის ტურნირს დაგიჯდება."
        actions={
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
            შეცდომის ჩაწერა
          </Button>
        }
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <Segmented
              value={scope}
              onChange={setScope}
              ariaLabel="დროის პერიოდი"
              options={[
                { value: 'all', label: 'მთელი პერიოდი' },
                { value: '30d', label: '30 days' },
                { value: '7d', label: '7 days' },
              ]}
            />
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'all' | MistakeCategory)}
              className="!h-8 w-auto min-w-44 text-xs"
              aria-label="კატეგორიის ფილტრი"
            >
              <option value="all">ყველა კატეგორია</option>
              {MISTAKE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {MISTAKE_CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
            <Segmented
              value={resolution}
              onChange={setResolution}
              size="sm"
              ariaLabel="გადაჭრის ფილტრი"
              options={[
                { value: 'all', label: 'ყველა' },
                { value: 'open', label: 'გადაუჭრელი' },
                { value: 'resolved', label: 'გადაჭრილი' },
              ]}
            />
            <div className="relative min-w-[180px] flex-1">
              <Icon name="search" size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-dim" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ჩანაწერების ძებნა…"
                className="!h-8 pl-8 text-xs"
              />
            </div>
          </div>
        }
      />

      {scoped.length > 0 && (
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="განმეორებადი სისუსტეები"
              icon="alert"
              subtitle="კატეგორიები, სადაც ამ პერიოდში სამი ან მეტი ჩანაწერია."
            />
            <CardBody>
              {recurring.length === 0 ? (
                <p className="text-sm text-dim">
                  ჯერ არცერთ კატეგორიას სამ ჩანაწერამდე არ მიუღწევია. აქ ჯერ კანონზომიერება არ არის —
                  მხოლოდ ცალკეული შეცდომები.
                </p>
              ) : (
                <BarList
                  rows={recurring.map((item) => ({
                    id: item.category,
                    label: item.label,
                    value: item.count,
                  }))}
                  onRowClick={(id) => setCategory(id as MistakeCategory)}
                />
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="ყველა კატეგორია" icon="chart" subtitle={`${scoped.length} ჩანაწერი ამ პერიოდში`} />
            <CardBody>
              <div className="mb-4 grid grid-cols-3 gap-4">
                <Stat label="სულ" value={scoped.length} />
                <Stat label="გადაუჭრელი" value={scoped.filter((m) => !m.resolved).length} tone="warning" />
                <Stat label="მაღალი სიმძიმის" value={scoped.filter((m) => m.severity === 'high').length} />
              </div>
              <BarList
                rows={counts.map((item) => ({ id: item.category, label: item.label, value: item.count }))}
                onRowClick={(id) => setCategory(id as MistakeCategory)}
                emptyMessage="ამ პერიოდში შეცდომები არ დაფიქსირებულა."
              />
            </CardBody>
          </Card>
        </div>
      )}

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon="alert"
            title={corpus.mistakes.length ? 'ამ ფილტრებს ჩანაწერი არ შეესაბამება' : 'შეცდომების ჟურნალი ცარიელია'}
            description={
              corpus.mistakes.length
                ? 'სცადე პერიოდის გაფართოება ან კატეგორიის ფილტრის მოხსნა.'
                : 'ჩაწერე შეცდომა მაშინვე, სანამ ზუსტად გახსოვს, რატომ მოხდა. სწორედ ეს განყოფილება ცვლის შენს შედეგებს ყველაზე სწრაფად.'
            }
            action={
              <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                შეცდომის ჩაწერა
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((mistake) => {
            const expanded = expandedId === mistake.id;
            const topic = topicName(mistake.topicId);
            const problem = problemTitle(mistake.problemId);
            return (
              <Card key={mistake.id} className={expanded ? 'border-border-strong' : ''}>
                <div className="flex items-start gap-3 p-3.5 sm:p-4">
                  <button
                    type="button"
                    onClick={() => setFocus(expanded ? null : mistake.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="neutral">{MISTAKE_CATEGORY_LABELS[mistake.category]}</Badge>
                      <Badge tone={SEVERITY_TONE[mistake.severity]}>{SEVERITY_LABELS[mistake.severity]}</Badge>
                      {mistake.resolved && (
                        <Badge tone="positive" icon="check">
                          გადაჭრილი
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1.5 text-[15px] text-text">{mistake.description}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-dim">
                      <span>{formatDateMedium(mistake.date)}</span>
                      {topic && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{topic}</span>
                        </>
                      )}
                      {problem && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{problem}</span>
                        </>
                      )}
                    </p>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={mistake.resolved ? 'refresh' : 'checkCircle'}
                      iconOnly
                      aria-label={mistake.resolved ? 'მონიშნე გადაუჭრელად' : 'მონიშნე გადაჭრილად'}
                      onClick={() => void mistakesRepo.setResolved(mistake.id, !mistake.resolved)}
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={expanded ? 'chevronUp' : 'chevronDown'}
                      iconOnly
                      aria-label={expanded ? 'ჩაკეცვა' : 'გაშლა'}
                      onClick={() => setFocus(expanded ? null : mistake.id)}
                    />
                  </div>
                </div>

                {expanded && (
                  <div className="animate-in space-y-3.5 border-t border-border px-3.5 py-4 sm:px-4">
                    {[
                      { label: 'რატომ მოხდა', value: mistake.cause },
                      { label: 'სწორი მსჯელობა', value: mistake.correction },
                      { label: 'როგორ ავიცილებ თავიდან', value: mistake.prevention },
                    ].map((section) => (
                      <div key={section.label}>
                        <p className="text-[11px] font-semibold tracking-wider text-dim uppercase">
                          {section.label}
                        </p>
                        <p className={`mt-1 text-sm whitespace-pre-wrap ${section.value ? 'text-muted' : 'text-dim italic'}`}>
                          {section.value || 'ჯერ არ არის დაწერილი'}
                        </p>
                      </div>
                    ))}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditing(mistake)}>
                        რედაქტირება
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        icon="trash"
                        className="ml-auto text-dim hover:text-negative"
                        onClick={() => void remove(mistake)}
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
      )}

      <MistakeForm
        open={creating || editing !== null}
        mistake={editing}
        topics={corpus.topics}
        problems={corpus.problems}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
    </>
  );
}
