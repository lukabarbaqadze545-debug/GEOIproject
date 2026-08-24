/**
 * Weekly / monthly report index.
 *
 * Lists the last two years of periods, marks which ones have a written report,
 * and shows the headline numbers for each so an unwritten week still tells you
 * something. Opening a period creates the report on demand.
 */
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, CardBody, CardHeader, Stat } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useAnalyticsCorpus, useReports } from '@/state/queries';
import { computePeriodStats } from '@/analytics/stats';
import { hasWrittenContent, periodRange } from '@/reports/generate';
import {
  addMonths,
  addWeeks,
  currentMonthKey,
  currentWeekKey,
  formatMonthLong,
  formatWeekLabel,
} from '@/lib/date';
import { formatHours, formatPercent } from '@/lib/time';
import type { ReportKind } from '@/domain/types';

const PERIODS_SHOWN = 26;

export interface ReportsListPageProps {
  kind: ReportKind;
}

export function ReportsListPage({ kind }: ReportsListPageProps) {
  const reports = useReports(kind);
  const corpus = useAnalyticsCorpus();
  const navigate = useNavigate();

  const periodKeys = useMemo(() => {
    const current = kind === 'weekly' ? currentWeekKey() : currentMonthKey();
    const step = kind === 'weekly' ? addWeeks : addMonths;
    return Array.from({ length: PERIODS_SHOWN }, (_, i) => step(current, -i));
  }, [kind]);

  const rows = useMemo(
    () =>
      periodKeys.map((periodKey) => {
        const { start, end } = periodRange(kind, periodKey);
        const stats = computePeriodStats({ periodKey, kind, start, end, ...corpus });
        const report = reports.find((r) => r.periodKey === periodKey) ?? null;
        return { periodKey, stats, report, start, end };
      }),
    [periodKeys, kind, corpus, reports],
  );

  const written = rows.filter((row) => row.report && hasWrittenContent(row.report)).length;
  const label = kind === 'weekly' ? 'კვირა' : 'თვე';

  return (
    <>
      <PageHeader
        title={kind === 'weekly' ? 'კვირის ანგარიშები' : 'თვის ანგარიშები'}
        description={`სტატისტიკა ავტომატურად ივსება. სწორედ დაწერილი ნაწილი გხდის უკეთესს.`}
        actions={
          <Button
            variant="primary"
            icon="edit"
            onClick={() =>
              navigate(`/reports/${kind}/${kind === 'weekly' ? currentWeekKey() : currentMonthKey()}`)
            }
          >
            Write this {label}'s report
          </Button>
        }
      />

      <Card className="mb-4">
        <CardBody className="pt-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="დაწერილი ანგარიშები" value={written} tone="accent" />
            <Stat label={`${label}s tracked`} value={rows.filter((r) => r.stats.activeDays > 0).length} />
            <Stat
              label="სულ ფოკუსირებული"
              value={formatHours(rows.reduce((sum, r) => sum + r.stats.focusedSeconds, 0))}
            />
            <Stat
              label="ამოცანები"
              value={rows.reduce((sum, r) => sum + r.stats.results.attempted, 0)}
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="ისტორია"
          icon="report"
          subtitle={`ბოლო ${PERIODS_SHOWN} ${label}, უახლესი პირველი`}
        />
        <CardBody className="px-0 sm:px-0">
          <ul className="divide-y divide-border">
            {rows.map(({ periodKey, stats, report }) => {
              const isWritten = report !== null && hasWrittenContent(report);
              const hasActivity = stats.activeDays > 0;
              return (
                <li key={periodKey}>
                  <button
                    type="button"
                    onClick={() => navigate(`/reports/${kind}/${periodKey}`)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-text">
                          {kind === 'weekly' ? `Week ${periodKey.split('-W')[1]}` : formatMonthLong(periodKey)}
                        </span>
                        <span className="text-xs text-dim">
                          {kind === 'weekly' ? formatWeekLabel(periodKey) : ''}
                        </span>
                        {isWritten ? (
                          <Badge tone="positive" icon="check">
                            დაწერილი
                          </Badge>
                        ) : hasActivity ? (
                          <Badge tone="warning">არ არის დაწერილი</Badge>
                        ) : null}
                      </div>
                      <p className="nums mt-1 flex flex-wrap items-center gap-x-2 text-xs text-dim">
                        {hasActivity ? (
                          <>
                            <span>{formatHours(stats.focusedSeconds)} focused</span>
                            <span aria-hidden="true">·</span>
                            <span>{stats.results.attempted} problems</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatPercent(stats.results.independentRate)} solved alone</span>
                            {stats.contestsFinished > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {stats.contestsFinished} contest{stats.contestsFinished === 1 ? '' : 's'}
                                </span>
                              </>
                            )}
                          </>
                        ) : (
                          <span>აქტივობა არ დაფიქსირებულა</span>
                        )}
                      </p>
                    </div>
                    <Icon name="chevronRight" size={16} className="shrink-0 text-dim" />
                  </button>
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>
    </>
  );
}
