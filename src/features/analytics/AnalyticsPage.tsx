/**
 * Analytics.
 *
 * Rules this screen follows:
 *  - Every rate shows its denominator, so 100% from one problem is obvious.
 *  - Comparisons appear only when both periods have enough data.
 *  - Nothing is described as a strength or weakness below a minimum sample.
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Segmented,
  Stat,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { BarList, DailyBars, ResultMix } from '@/components/charts/Charts';
import { useAnalyticsCorpus } from '@/state/queries';
import { useSettings } from '@/state/SettingsProvider';
import { averageSolveSeconds, computePeriodStats } from '@/analytics/stats';
import {
  MIN_PROBLEMS_FOR_RATE_CLAIM,
  buildInsights,
  comparePeriods,
  rankTopicsNeedingWork,
} from '@/analytics/compare';
import {
  addMonths,
  addWeeks,
  currentMonthKey,
  currentWeekKey,
  formatMonthLong,
  formatWeekLabel,
  monthRange,
  weekRange,
} from '@/lib/date';
import { formatDelta, formatDuration, formatHours, formatPercent } from '@/lib/time';

type Scope = 'week' | 'month';

export function AnalyticsPage() {
  const corpus = useAnalyticsCorpus();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [scope, setScope] = useState<Scope>('week');
  /** Display form of `scope`; the stored value stays 'week' | 'month'. */
  const scopeLabel = scope === 'week' ? 'კვირაში' : 'თვეში';

  const { current, previous, label, previousLabel } = useMemo(() => {
    if (scope === 'week') {
      const key = currentWeekKey();
      const previousKey = addWeeks(key, -1);
      return {
        current: computePeriodStats({ periodKey: key, kind: 'weekly', ...weekRange(key), ...corpus }),
        previous: computePeriodStats({
          periodKey: previousKey,
          kind: 'weekly',
          ...weekRange(previousKey),
          ...corpus,
        }),
        label: formatWeekLabel(key),
        previousLabel: 'previous week',
      };
    }
    const key = currentMonthKey();
    const previousKey = addMonths(key, -1);
    return {
      current: computePeriodStats({ periodKey: key, kind: 'monthly', ...monthRange(key), ...corpus }),
      previous: computePeriodStats({
        periodKey: previousKey,
        kind: 'monthly',
        ...monthRange(previousKey),
        ...corpus,
      }),
      label: formatMonthLong(key),
      previousLabel: 'previous month',
    };
  }, [scope, corpus]);

  const comparison = useMemo(() => comparePeriods(current, previous), [current, previous]);
  const insights = useMemo(
    () => buildInsights(current, previous, corpus.topics, scope),
    [current, previous, corpus.topics, scope],
  );
  const needsWork = useMemo(() => rankTopicsNeedingWork(current), [current]);

  // All-time topic view — a week is too short to judge a topic.
  const allTime = useMemo(() => {
    const dates = [
      ...corpus.problems.map((p) => p.dateAttempted),
      ...corpus.sessions.map((s) => s.date),
    ].sort();
    const start = dates[0] ?? current.start;
    const end = dates[dates.length - 1] ?? current.end;
    return computePeriodStats({ periodKey: 'all', kind: 'range', start, end, ...corpus });
  }, [corpus, current.start, current.end]);

  const topicRows = useMemo(
    () =>
      allTime.topics
        .filter((topic) => topic.problems > 0)
        .map((topic) => ({
          id: topic.topicId,
          label: topic.name,
          value: topic.problems,
          highlight: topic.solvedIndependently,
          hint: formatPercent(topic.solvedIndependently / topic.problems),
        })),
    [allTime.topics],
  );

  const strongTopics = useMemo(
    () =>
      allTime.topics
        .filter((t) => t.problems >= 4)
        .map((t) => ({ ...t, ratio: t.solvedIndependently / t.problems }))
        .sort((a, b) => b.ratio - a.ratio),
    [allTime.topics],
  );

  const avgSolveAllTime = useMemo(() => averageSolveSeconds(corpus.problems), [corpus.problems]);
  const revisionBacklog = corpus.problems.filter((p) => p.needsRevision && p.revisionDoneAt === null);

  const hasData = corpus.problems.length > 0 || corpus.sessions.length > 0;

  if (!hasData) {
    return (
      <>
        <PageHeader title="ანალიტიკა" description="სწავლის ნამდვილი მაჩვენებლები და არა ლამაზი ციფრები." />
        <Card>
          <EmptyState
            icon="chart"
            title="ჯერ გასაანალიზებელი არაფერია"
            description="დაამატე რამდენიმე ამოცანა და სასწავლო სესია. როცა მონაცემები საკმარისი გახდება, ეს გვერდი პერიოდებს შეადარებს და გაჩვენებს, რა უმჯობესდება სინამდვილეში — და მხოლოდ მაშინ, როცა ციფრები ამას ადასტურებს."
            action={
              <Button variant="primary" icon="plus" onClick={() => navigate('/problems')}>
                ამოცანის დამატება
              </Button>
            }
          />
        </Card>
      </>
    );
  }

  const enoughForClaims =
    current.results.attempted >= MIN_PROBLEMS_FOR_RATE_CLAIM &&
    previous.results.attempted >= MIN_PROBLEMS_FOR_RATE_CLAIM;

  return (
    <>
      <PageHeader
        title="ანალიტიკა"
        description={label}
        toolbar={
          <Segmented
            value={scope}
            onChange={setScope}
            ariaLabel="ანალიზის პერიოდი"
            options={[
              { value: 'week', label: 'ეს კვირა vs წინა' },
              { value: 'month', label: 'ეს თვე vs წინა' },
            ]}
          />
        }
      />

      {/* --------------------------- Headline numbers ------------------------ */}
      <Card className="mb-4">
        <CardBody className="pt-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <ComparedStat
              label="ფოკუსირებული სწავლა"
              value={formatHours(current.focusedSeconds)}
              delta={comparison.focusedSeconds.ratio === null ? null : comparison.focusedSeconds.ratio * 100}
              hint={`${previousLabel}: ${formatHours(previous.focusedSeconds)}`}
            />
            <ComparedStat
              label="ნაცადი ამოცანები"
              value={String(current.results.attempted)}
              delta={comparison.attempted.absolute}
              deltaSuffix=""
              hint={`${previousLabel}: ${previous.results.attempted}`}
            />
            <ComparedStat
              label="დამოუკიდებლად ამოხსნილი"
              value={String(current.results.solvedIndependently)}
              delta={comparison.solvedIndependently.absolute}
              deltaSuffix=""
              hint={`${previousLabel}: ${previous.results.solvedIndependently}`}
            />
            <ComparedStat
              label="დამოუკიდებლობის მაჩვენებელი"
              value={formatPercent(current.results.independentRate)}
              delta={
                enoughForClaims && comparison.independentRate.absolute !== null
                  ? comparison.independentRate.absolute * 100
                  : null
              }
              deltaSuffix=" pts"
              hint={
                enoughForClaims
                  ? `${previousLabel}: ${formatPercent(previous.results.independentRate)}`
                  : `Needs ${MIN_PROBLEMS_FOR_RATE_CLAIM}+ problems in both periods to compare`
              }
            />
          </div>
        </CardBody>
      </Card>

      {insights.length > 0 && (
        <Card className="mb-4">
          <CardHeader
            title="რას ამბობს მონაცემები"
            icon="sparkles"
            subtitle="ყოველი დასკვნა მის უკან მდგარ მტკიცებულებასთან ერთადაა ნაჩვენები."
          />
          <CardBody className="space-y-3">
            {insights.map((insight) => (
              <div key={insight.id} className="flex items-start gap-2.5">
                <Icon
                  name={
                    insight.tone === 'positive' ? 'arrowUp' : insight.tone === 'negative' ? 'arrowDown' : 'info'
                  }
                  size={15}
                  className={`mt-0.5 shrink-0 ${
                    insight.tone === 'positive'
                      ? 'text-positive'
                      : insight.tone === 'negative'
                        ? 'text-negative'
                        : 'text-dim'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm text-text">{insight.text}</p>
                  <p className="mt-0.5 text-xs text-dim">{insight.evidence}</p>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ----------------------------- Problem mix ------------------------- */}
        <Card>
          <CardHeader
            title="ამოცანების ამოხსნა"
            icon="list"
            subtitle={`${current.results.attempted} ნაცადი ამ ${scopeLabel}`}
          />
          <CardBody>
            <ResultMix results={current.results} />
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-4">
              <Stat
                label="მინიშნების წილი"
                value={formatPercent(current.results.hintRate)}
                hint={`${current.results.solvedWithHint} of ${current.results.attempted}`}
              />
              <Stat
                label="განხილვის წილი"
                value={formatPercent(current.results.editorialRate)}
                hint={`${current.results.solvedAfterEditorial} of ${current.results.attempted}`}
              />
              <Stat
                label="ამოუხსნელის წილი"
                value={formatPercent(current.results.unsolvedRate)}
                hint={`${current.results.unsolved + current.results.retryLater} of ${current.results.attempted}`}
              />
              <Stat
                label="საშ. დრო / ამოხსნილზე"
                value={
                  current.averageSolveSeconds === null ? '—' : formatDuration(current.averageSolveSeconds)
                }
                hint={
                  avgSolveAllTime === null ? 'no timed solves' : `all time: ${formatDuration(avgSolveAllTime)}`
                }
              />
            </div>
          </CardBody>
        </Card>

        {/* ------------------------------- Time ------------------------------ */}
        <Card>
          <CardHeader
            title="ფოკუსირებული სასწავლო დრო"
            icon="clock"
            subtitle={`${current.activeDays} active day${current.activeDays === 1 ? '' : 's'} of ${current.days.length}`}
          />
          <CardBody>
            <DailyBars
              days={current.days}
              targetSeconds={settings.dailyStudyTargetMinutes * 60}
              height={140}
              labelMode={scope === 'week' ? 'weekday' : 'date'}
            />
            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-4">
              <Stat label="სულ" value={formatHours(current.focusedSeconds)} tone="accent" />
              <Stat
                label="საშუალო აქტიურ დღეზე"
                value={
                  current.activeDays
                    ? formatDuration(current.focusedSeconds / current.activeDays)
                    : '—'
                }
              />
            </div>
            <p className="mt-3 flex items-start gap-1.5 text-xs text-dim">
              <Icon name="info" size={12} className="mt-0.5 shrink-0" />
              წყვეტილი ხაზი შენი დღიური სასწავლო მიზანია ({settings.dailyStudyTargetMinutes} წუთი).
            </p>
          </CardBody>
        </Card>

        {/* ------------------------------ Topics ----------------------------- */}
        <Card>
          <CardHeader
            title="თემები — მთელი პერიოდი"
            icon="layers"
            subtitle="ნაცადი, სადაც დამოუკიდებლად ამოხსნილი წილი გამოკვეთილია."
          />
          <CardBody>
            <BarList
              rows={topicRows}
              highlightLabel="დამოუკიდებლად"
              valueLabel="ნაცადი"
              onRowClick={(id) => navigate(`/topics?focus=${id}`)}
              emptyMessage="ჯერ არცერთი ამოცანა არ არის თემაზე მიბმული."
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="ყველაზე ძლიერი და სუსტი"
            icon="target"
            subtitle="რანჟირდება მხოლოდ ის თემები, სადაც ოთხი ან მეტი ამოცანაა დაფიქსირებული."
          />
          <CardBody>
            {strongTopics.length < 2 ? (
              <p className="text-sm text-dim">
                მონაცემები ჯერ არ არის საკმარისი. თემას სულ მცირე ოთხი დაფიქსირებული ამოცანა სჭირდება,
                სანამ მას სხვას სამართლიანად შევადარებთ — ერთ-ორ ამოცანაზე რანჟირება მხოლოდ ხმაური იქნებოდა.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-[11px] font-semibold tracking-wider text-dim uppercase">
                    ყველაზე ძლიერი
                  </p>
                  <ul className="space-y-1.5">
                    {strongTopics.slice(0, 3).map((topic) => (
                      <li key={topic.topicId} className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="min-w-0 truncate text-text">{topic.name}</span>
                        <span className="nums shrink-0 text-positive">
                          {formatPercent(topic.ratio)}
                          <span className="ml-1.5 text-dim">
                            ({topic.solvedIndependently}/{topic.problems})
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-border pt-4">
                  <p className="mb-2 text-[11px] font-semibold tracking-wider text-dim uppercase">
                    ყველაზე სუსტი
                  </p>
                  <ul className="space-y-1.5">
                    {strongTopics
                      .slice(-3)
                      .reverse()
                      .map((topic) => (
                        <li key={topic.topicId} className="flex items-center justify-between gap-3 text-[13px]">
                          <span className="min-w-0 truncate text-text">{topic.name}</span>
                          <span className="nums shrink-0 text-negative">
                            {formatPercent(topic.ratio)}
                            <span className="ml-1.5 text-dim">
                              ({topic.solvedIndependently}/{topic.problems})
                            </span>
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            )}

            {needsWork.length > 0 && (
              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2 text-[11px] font-semibold tracking-wider text-dim uppercase">
                  მუშაობა სჭირდება ამ {scopeLabel}
                </p>
                <ul className="space-y-1.5">
                  {needsWork.slice(0, 3).map((topic) => (
                    <li key={topic.topicId} className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="min-w-0 truncate text-text">{topic.name}</span>
                      <span className="shrink-0 text-xs text-dim">{topic.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardBody>
        </Card>

        {/* ------------------------------ Mistakes --------------------------- */}
        <Card>
          <CardHeader
            title="შეცდომების კატეგორიები"
            icon="alert"
            subtitle={`${current.mistakeTotal} ამ ${scopeLabel} · ${allTime.mistakeTotal} მთელ პერიოდში`}
          />
          <CardBody>
            <BarList
              rows={allTime.mistakes.map((m) => ({ id: m.category, label: m.label, value: m.count }))}
              onRowClick={() => navigate('/mistakes')}
              emptyMessage="შეცდომები ჯერ არ დაფიქსირებულა. როცა ჩაწერ, კანონზომიერება აქ გამოჩნდება."
            />
            {current.mistakeTotal > 0 && previous.mistakeTotal > 0 && (
              <p className="mt-3 border-t border-border pt-3 text-xs text-dim">
                {current.mistakeTotal} ამ {scopeLabel} vs {previous.mistakeTotal} წინაში — გაითვალისწინე, რომ
                მეტი ჩაწერილი შეცდომა შეიძლება უკეთეს აღრიცხვას ნიშნავდეს და არა უარეს შედეგს.
              </p>
            )}
          </CardBody>
        </Card>

        {/* ------------------------------ Backlog ---------------------------- */}
        <Card>
          <CardHeader title="დაგროვილი და ტურნირები" icon="bookmark" />
          <CardBody>
            <div className="grid grid-cols-2 gap-4">
              <Stat
                label="გასამეორებელი"
                value={revisionBacklog.length}
                hint="მონიშნული ამოცანები, მთელი პერიოდი"
                tone={revisionBacklog.length > 5 ? 'warning' : 'neutral'}
              />
              <Stat
                label="დასამუშავებელი ამოცანები"
                value={corpus.upsolve.filter((u) => !u.done).length}
                hint="ტურნირის გადაუჭრელი ამოცანები"
                tone={corpus.upsolve.filter((u) => !u.done).length > 3 ? 'warning' : 'neutral'}
              />
              <Stat
                label="დასრულებული ტურნირები"
                value={current.contestsFinished}
                hint={`${previousLabel}: ${previous.contestsFinished}`}
              />
              <Stat
                label="გადაუჭრელი შეცდომები"
                value={corpus.mistakes.filter((m) => !m.resolved).length}
                hint="მთელი პერიოდი"
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
              <Button size="sm" variant="ghost" iconRight="arrowRight" onClick={() => navigate('/problems')}>
                ამოცანები
              </Button>
              <Button size="sm" variant="ghost" iconRight="arrowRight" onClick={() => navigate('/mistakes')}>
                Mistake Book
              </Button>
              <Button size="sm" variant="ghost" iconRight="arrowRight" onClick={() => navigate('/contest')}>
                დასამუშავებელი ამოცანები
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>

      <p className="mt-5 flex items-start gap-2 text-xs text-dim">
        <Icon name="shield" size={13} className="mt-0.5 shrink-0" />
        <span>
          აქ ყოველი ციფრი შენ მიერ შეყვანილი ჩანაწერებიდან გამოითვლება. არაფერია მიახლოებით შეფასებული, ხოლო
          შედარებითი დასკვნები არ ჩნდება მანამ, სანამ მათი დამადასტურებელი მონაცემები არ დაგროვდება.
        </span>
      </p>
    </>
  );
}

function ComparedStat({
  label,
  value,
  delta,
  hint,
  deltaSuffix = '%',
}: {
  label: string;
  value: string;
  delta: number | null;
  hint?: string;
  deltaSuffix?: string;
}) {
  const tone = delta === null || Math.abs(delta) < 0.5 ? 'neutral' : delta > 0 ? 'positive' : 'negative';
  return (
    <div className="min-w-0">
      <p className="truncate text-[11px] font-medium tracking-wide text-dim uppercase">{label}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="nums text-2xl leading-none font-semibold">{value}</span>
        {delta !== null && (
          <Badge tone={tone === 'neutral' ? 'neutral' : tone}>
            {formatDelta(delta, deltaSuffix === '%' ? 0 : 0, deltaSuffix)}
          </Badge>
        )}
      </div>
      {hint && <p className="mt-1.5 text-xs leading-snug text-dim">{hint}</p>}
    </div>
  );
}
