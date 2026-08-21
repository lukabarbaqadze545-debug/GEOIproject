/**
 * Report editor.
 *
 * The statistics block is generated and frozen onto the report; the prose is
 * yours. Custom sections can be added and reordered, and the whole thing
 * exports to a real .docx, Markdown or plain text.
 *
 * Autosave is debounced and flushed on navigation, so there is no Save button
 * to forget before closing the tab.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  Input,
  Textarea,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { Modal } from '@/components/ui/Modal';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useAnalyticsCorpus, useReport } from '@/state/queries';
import { useSettings } from '@/state/SettingsProvider';
import { reportsRepo } from '@/db/repositories';
import { makeSection } from '@/domain/factories';
import { computePeriodStats } from '@/analytics/stats';
import { buildInsights } from '@/analytics/compare';
import {
  ensureBuiltInSections,
  generateReport,
  periodRange,
  periodTitle,
  refreshReportStats,
  sortedSections,
  statLines,
  type ReportSourceData,
} from '@/reports/generate';
import { reportFileBase, reportToMarkdownText, reportToPlainText } from '@/reports/export/report';
import { downloadBlob, downloadText, safeFileName } from '@/lib/download';
import { DailyBars, ResultMix, BarList } from '@/components/charts/Charts';
import { addMonths, addWeeks } from '@/lib/date';
import { formatDuration } from '@/lib/time';
import type { Report, ReportKind, ReportSection } from '@/domain/types';

export interface ReportEditorPageProps {
  kind: ReportKind;
}

export function ReportEditorPage({ kind }: ReportEditorPageProps) {
  const { periodKey } = useParams<{ periodKey: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { settings } = useSettings();
  const corpus = useAnalyticsCorpus();
  const stored = useReport(kind, periodKey);

  const [local, setLocal] = useState<Report | null>(null);
  const [exporting, setExporting] = useState(false);
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const pending = useRef<Partial<Report>>({});
  const saveTimer = useRef<number | undefined>(undefined);

  const source: ReportSourceData = useMemo(() => corpus, [corpus]);

  const previousStats = useMemo(() => {
    if (!periodKey) return null;
    const previousKey = kind === 'weekly' ? addWeeks(periodKey, -1) : addMonths(periodKey, -1);
    const range = periodRange(kind, previousKey);
    return computePeriodStats({ periodKey: previousKey, kind, ...range, ...corpus });
  }, [kind, periodKey, corpus]);

  // Create the report on first visit, and top up built-in sections if the app
  // added new prompts since the report was made. `ensure` is transactional, and
  // the ref stops a second attempt while the first is still in flight.
  const creating = useRef<string | null>(null);
  useEffect(() => {
    if (!periodKey || stored === undefined) return;

    if (stored === null) {
      if (creating.current === periodKey) return;
      creating.current = periodKey;
      void reportsRepo
        .ensure(kind, periodKey, () => generateReport(kind, periodKey, source))
        .catch((error: unknown) => {
          creating.current = null;
          console.error('Could not create the report', error);
        });
      return;
    }

    creating.current = null;
    const upgraded = ensureBuiltInSections(stored);
    if (upgraded !== stored) void reportsRepo.put(upgraded);
  }, [stored, periodKey, kind, source]);

  useEffect(() => {
    setLocal(stored ?? null);
  }, [stored?.id, periodKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const report = local ?? stored ?? null;

  const flush = useCallback(() => {
    if (!report || !Object.keys(pending.current).length) return;
    const patch = pending.current;
    pending.current = {};
    void reportsRepo.update(report.id, patch);
  }, [report]);

  const save = useCallback(
    (patch: Partial<Report>) => {
      setLocal((current) => (current ? { ...current, ...patch } : current));
      pending.current = { ...pending.current, ...patch };
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(flush, 600);
    },
    [flush],
  );

  useEffect(() => {
    return () => {
      window.clearTimeout(saveTimer.current);
      flush();
    };
  }, [flush]);

  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  const insights = useMemo(() => {
    if (!report?.stats) return [];
    return buildInsights(report.stats, previousStats, corpus.topics, kind === 'weekly' ? 'week' : 'month');
  }, [report?.stats, previousStats, corpus.topics, kind]);

  if (!periodKey) {
    navigate(`/reports/${kind}`);
    return null;
  }

  if (!report) {
    return (
      <Card>
        <div className="px-6 py-14 text-center">
          <p className="text-sm text-dim">Preparing report…</p>
        </div>
      </Card>
    );
  }

  const stats = report.stats;
  const range = periodRange(kind, periodKey);

  const updateSection = (sectionId: string, body: string) =>
    save({ sections: report.sections.map((s) => (s.id === sectionId ? { ...s, body } : s)) });

  const renameSection = (sectionId: string, heading: string) =>
    save({ sections: report.sections.map((s) => (s.id === sectionId ? { ...s, heading } : s)) });

  const moveSection = (section: ReportSection, direction: -1 | 1) => {
    const ordered = sortedSections(report);
    const index = ordered.findIndex((s) => s.id === section.id);
    const swapWith = ordered[index + direction];
    if (!swapWith) return;
    save({
      sections: report.sections.map((s) => {
        if (s.id === section.id) return { ...s, order: swapWith.order };
        if (s.id === swapWith.id) return { ...s, order: section.order };
        return s;
      }),
    });
  };

  const removeSection = async (section: ReportSection) => {
    const ok = await confirm({
      title: `Remove "${section.heading}"?`,
      message: section.body.trim()
        ? 'This section has text in it. Removing it deletes that text.'
        : 'This section is empty.',
      confirmLabel: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    save({ sections: report.sections.filter((s) => s.id !== section.id) });
  };

  const addSection = () => {
    const heading = newSectionName.trim();
    if (!heading) return;
    const maxOrder = report.sections.reduce((m, s) => Math.max(m, s.order), 0);
    save({ sections: [...report.sections, makeSection(heading, maxOrder + 10, true)] });
    setNewSectionName('');
    setAddingSection(false);
  };

  const refresh = async () => {
    flush();
    const current = (await reportsRepo.get(report.id)) ?? report;
    await reportsRepo.put(refreshReportStats(current, source));
    toast('Statistics refreshed', { detail: 'Your writing is untouched.' });
  };

  const exportDocx = async () => {
    setExporting(true);
    try {
      flush();
      // The Word exporter pulls in a large OOXML library; load it only when
      // the user actually asks for a .docx.
      const { reportToDocxBlob } = await import('@/reports/export/report.docx');
      const blob = await reportToDocxBlob(report, corpus.topics, insights, settings.displayName);
      downloadBlob(blob, `${safeFileName(reportFileBase(report))}.docx`);
      toast('Word document exported', { tone: 'success' });
    } catch (error) {
      toast('Export failed', { tone: 'error', detail: String(error) });
    } finally {
      setExporting(false);
    }
  };

  const exportMarkdown = () => {
    flush();
    downloadText(
      reportToMarkdownText(report, corpus.topics, insights),
      `${safeFileName(reportFileBase(report))}.md`,
      'text/markdown;charset=utf-8',
    );
    toast('Markdown exported', { tone: 'success' });
  };

  const exportText = () => {
    flush();
    downloadText(reportToPlainText(report, corpus.topics, insights), `${safeFileName(reportFileBase(report))}.txt`);
    toast('Text file exported', { tone: 'success' });
  };

  const step = (delta: number) => {
    const next = kind === 'weekly' ? addWeeks(periodKey, delta) : addMonths(periodKey, delta);
    navigate(`/reports/${kind}/${next}`);
  };

  return (
    <>
      <PageHeader
        title={periodTitle(kind, periodKey)}
        description={`${range.start} → ${range.end}`}
        actions={
          <>
            <Button variant="ghost" size="sm" icon="chevronLeft" iconOnly aria-label="Previous period" onClick={() => step(-1)} />
            <Button variant="ghost" size="sm" icon="chevronRight" iconOnly aria-label="Next period" onClick={() => step(1)} />
            <Button variant="ghost" icon="list" onClick={() => navigate(`/reports/${kind}`)}>
              All reports
            </Button>
            <Button variant="secondary" icon="refresh" onClick={() => void refresh()}>
              Refresh stats
            </Button>
            <Button variant="primary" icon="download" onClick={() => void exportDocx()} disabled={exporting}>
              Export as Word
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader
              title="Report"
              icon="report"
              action={<Badge tone="neutral">Autosaved</Badge>}
            />
            <CardBody>
              <Field label="Title">
                <Input value={report.title} onChange={(e) => save({ title: e.target.value })} />
              </Field>
            </CardBody>
          </Card>

          {sortedSections(report).map((section, index, all) => (
            <Card key={section.id}>
              <div className="flex items-center gap-2 px-4 pt-3.5 pb-2 sm:px-5">
                {section.custom ? (
                  <input
                    value={section.heading}
                    onChange={(e) => renameSection(section.id, e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold tracking-wide text-muted uppercase focus:outline-none"
                    aria-label="Section heading"
                  />
                ) : (
                  <h2 className="min-w-0 flex-1 text-[13px] font-semibold tracking-wide text-muted uppercase">
                    {section.heading}
                  </h2>
                )}
                <div className="flex shrink-0 items-center gap-0.5">
                  {section.custom && <Badge tone="accent">Custom</Badge>}
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="chevronUp"
                    iconOnly
                    aria-label="Move section up"
                    disabled={index === 0}
                    onClick={() => moveSection(section, -1)}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="chevronDown"
                    iconOnly
                    aria-label="Move section down"
                    disabled={index === all.length - 1}
                    onClick={() => moveSection(section, 1)}
                  />
                  {section.custom && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="trash"
                      iconOnly
                      aria-label="Remove section"
                      className="text-dim hover:text-negative"
                      onClick={() => void removeSection(section)}
                    />
                  )}
                </div>
              </div>
              <CardBody className="pt-0">
                <Textarea
                  rows={4}
                  value={section.body}
                  onChange={(e) => updateSection(section.id, e.target.value)}
                  placeholder="Write here. Lines starting with - become bullets in the exported document."
                />
              </CardBody>
            </Card>
          ))}

          <Card>
            <CardHeader title="Anything else" icon="edit" subtitle="Free-form text, exported at the end." />
            <CardBody>
              <Textarea
                rows={4}
                value={report.freeform}
                onChange={(e) => save({ freeform: e.target.value })}
                placeholder="Anything that does not fit the sections above."
              />
            </CardBody>
          </Card>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon="plus" onClick={() => setAddingSection(true)}>
              Add custom section
            </Button>
            <Button variant="ghost" icon="download" onClick={exportMarkdown}>
              Export Markdown
            </Button>
            <Button variant="ghost" icon="download" onClick={exportText}>
              Export plain text
            </Button>
          </div>
        </div>

        {/* --------------------------- Auto statistics ------------------------ */}
        <div className="space-y-4">
          {stats && (
            <>
              <Card>
                <CardHeader
                  title="Statistics"
                  icon="chart"
                  subtitle={
                    report.statsGeneratedAt
                      ? `Snapshot taken ${new Date(report.statsGeneratedAt).toLocaleString()}`
                      : undefined
                  }
                />
                <CardBody>
                  <dl className="space-y-2">
                    {statLines(stats, corpus.topics).map((line) => (
                      <div key={line.label} className="flex items-baseline justify-between gap-3">
                        <dt className="min-w-0 text-[13px] text-muted">{line.label}</dt>
                        <dd className="nums shrink-0 text-[13px] font-medium text-text">
                          {line.value}
                          {line.hint && <span className="ml-1.5 font-normal text-dim">{line.hint}</span>}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Result mix" icon="chart" />
                <CardBody>
                  <ResultMix results={stats.results} />
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Focused study" icon="clock" />
                <CardBody>
                  <DailyBars
                    days={stats.days}
                    height={110}
                    labelMode={kind === 'weekly' ? 'weekday' : 'date'}
                  />
                </CardBody>
              </Card>

              {stats.topics.length > 0 && (
                <Card>
                  <CardHeader title="Topics practised" icon="layers" />
                  <CardBody>
                    <BarList
                      rows={stats.topics.map((topic) => ({
                        id: topic.topicId,
                        label: topic.name,
                        value: topic.problems,
                        highlight: topic.solvedIndependently,
                        hint: topic.seconds ? formatDuration(topic.seconds) : undefined,
                      }))}
                      highlightLabel="Solved alone"
                      valueLabel="Attempted"
                    />
                  </CardBody>
                </Card>
              )}

              {stats.mistakes.length > 0 && (
                <Card>
                  <CardHeader title="Mistakes" icon="alert" subtitle={`${stats.mistakeTotal} entries`} />
                  <CardBody>
                    <BarList
                      rows={stats.mistakes.map((m) => ({ id: m.category, label: m.label, value: m.count }))}
                    />
                  </CardBody>
                </Card>
              )}

              {insights.length > 0 && (
                <Card>
                  <CardHeader title="Observations" icon="sparkles" />
                  <CardBody className="space-y-2.5">
                    {insights.map((insight) => (
                      <div key={insight.id} className="flex items-start gap-2">
                        <Icon
                          name={
                            insight.tone === 'positive'
                              ? 'arrowUp'
                              : insight.tone === 'negative'
                                ? 'arrowDown'
                                : 'info'
                          }
                          size={14}
                          className={`mt-0.5 shrink-0 ${
                            insight.tone === 'positive'
                              ? 'text-positive'
                              : insight.tone === 'negative'
                                ? 'text-negative'
                                : 'text-dim'
                          }`}
                        />
                        <p className="text-[13px] text-muted">{insight.text}</p>
                      </div>
                    ))}
                  </CardBody>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      <Modal
        open={addingSection}
        onClose={() => setAddingSection(false)}
        title="Add a custom section"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddingSection(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={addSection} disabled={!newSectionName.trim()}>
              Add section
            </Button>
          </>
        }
      >
        <Field label="Section heading">
          <Input
            value={newSectionName}
            onChange={(e) => setNewSectionName(e.target.value)}
            placeholder="e.g. Codeforces round analysis"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter') addSection();
            }}
          />
        </Field>
      </Modal>
    </>
  );
}
