/**
 * Routes and the provider stack.
 *
 * Order matters: feedback (toasts/confirm) wraps everything because the timer
 * provider reports runaway timers through it, and settings sits above both so
 * the theme is applied before the first screen paints.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { FeedbackProvider } from '@/components/ui/feedback';
import { SettingsProvider } from '@/state/SettingsProvider';
import { TimerProvider } from '@/state/TimerProvider';
import { Button, Card } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { openDatabase } from '@/db/db';
import { bootstrapIfNeeded } from '@/db/seed';

// Eager: the three screens opened every single day.
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DailyPage } from '@/features/daily/DailyPage';
import { ProblemsPage } from '@/features/problems/ProblemsPage';

// Lazy: everything else. These are visited far less often, and the notebook in
// particular drags in the whole editor — keeping them out of the entry chunk is
// what makes the app open quickly over a phone connection.
const named = <K extends string>(key: K) =>
  <T extends Record<K, React.ComponentType<never>>>(module: T) => ({ default: module[key] });

const TopicsPage = lazy(() => import('@/features/topics/TopicsPage').then(named('TopicsPage')));
const ContestListPage = lazy(() =>
  import('@/features/contest/ContestListPage').then(named('ContestListPage')),
);
const ContestDetailPage = lazy(() =>
  import('@/features/contest/ContestDetailPage').then(named('ContestDetailPage')),
);
const ContestRunPage = lazy(() =>
  import('@/features/contest/ContestRunPage').then(named('ContestRunPage')),
);
const MistakesPage = lazy(() => import('@/features/mistakes/MistakesPage').then(named('MistakesPage')));
const ReportsListPage = lazy(() =>
  import('@/features/reports/ReportsListPage').then(named('ReportsListPage')),
);
const ReportEditorPage = lazy(() =>
  import('@/features/reports/ReportEditorPage').then(named('ReportEditorPage')),
);
const NotebookPage = lazy(() => import('@/features/notebook/NotebookPage').then(named('NotebookPage')));
const DocumentPage = lazy(() => import('@/features/notebook/DocumentPage').then(named('DocumentPage')));
const AnalyticsPage = lazy(() => import('@/features/analytics/AnalyticsPage').then(named('AnalyticsPage')));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then(named('SettingsPage')));

type BootState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; reason: string };

function StorageError({ reason }: { reason: string }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-bg p-5">
      <Card className="max-w-md p-6">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-negative-soft text-negative">
          <Icon name="alert" size={20} />
        </div>
        <h1 className="text-lg font-semibold">ლოკალური საცავი მიუწვდომელია</h1>
        <p className="mt-2 text-sm text-muted">{reason}</p>
        <p className="mt-3 text-sm text-dim">
          ეს აპლიკაცია ყველაფერს შენს მოწყობილობაზე ინახავს, ამიტომ საცავზე წვდომის გარეშე ვერ იმუშავებს.
          პრივატული რეჟიმიდან გამოსვლა ან ამ მისამართისთვის საიტის მონაცემების დაშვება მოაგვარებს ამას.
        </p>
        <Button className="mt-4" variant="primary" onClick={() => location.reload()}>
          თავიდან ცდა
        </Button>
      </Card>
    </div>
  );
}

function BootScreen() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-bg">
      <div className="flex flex-col items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Icon name="chevronRight" size={22} strokeWidth={2.5} />
        </div>
        <p className="text-sm text-dim">იხსნება შენი სასწავლო მონაცემები…</p>
      </div>
    </div>
  );
}

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <p className="text-sm text-dim">იტვირთება…</p>
    </div>
  );
}

export function App() {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await openDatabase();
      if (cancelled) return;
      if (!result.ok) {
        setBoot({ status: 'error', reason: result.reason });
        return;
      }
      try {
        await bootstrapIfNeeded();
      } catch (error) {
        // A failed seed must not block the app — the user's data still opens.
        console.error('საწყისი მონაცემების ჩატვირთვა ვერ მოხერხდა', error);
      }
      if (!cancelled) setBoot({ status: 'ready' });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (boot.status === 'loading') return <BootScreen />;
  if (boot.status === 'error') return <StorageError reason={boot.reason} />;

  return (
    <Router>
      <FeedbackProvider>
        <SettingsProvider>
          <TimerProvider>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<DashboardPage />} />

                  <Route path="daily" element={<DailyPage />} />
                  <Route path="daily/:date" element={<DailyPage />} />

                  <Route path="problems" element={<ProblemsPage />} />
                  <Route path="topics" element={<TopicsPage />} />

                  <Route path="contest" element={<ContestListPage />} />
                  <Route path="contest/:id" element={<ContestDetailPage />} />

                  <Route path="mistakes" element={<MistakesPage />} />

                  <Route path="reports" element={<Navigate to="/reports/weekly" replace />} />
                  <Route path="reports/weekly" element={<ReportsListPage kind="weekly" />} />
                  <Route path="reports/weekly/:periodKey" element={<ReportEditorPage kind="weekly" />} />
                  <Route path="reports/monthly" element={<ReportsListPage kind="monthly" />} />
                  <Route path="reports/monthly/:periodKey" element={<ReportEditorPage kind="monthly" />} />

                  <Route path="notebook" element={<NotebookPage />} />
                  <Route path="notebook/:id" element={<DocumentPage />} />

                  <Route path="analytics" element={<AnalyticsPage />} />
                  <Route path="settings" element={<SettingsPage />} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>

                {/* Contest Mode runs outside the shell: no navigation, no
                    backlog, nothing to look at but the clock. */}
                <Route path="/contest/:id/run" element={<ContestRunShell />} />
              </Routes>
            </Suspense>
          </TimerProvider>
        </SettingsProvider>
      </FeedbackProvider>
    </Router>
  );
}

function ContestRunShell() {
  return (
    <div className="min-h-[100dvh] bg-bg">
      <div className="safe-top mx-auto w-full max-w-4xl px-3 pt-4 pb-12 sm:px-5">
        <ContestRunPage />
      </div>
    </div>
  );
}
