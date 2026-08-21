/**
 * Settings, backup and data management.
 *
 * The backup section is the most important part of this screen. Everything
 * lives in this browser's IndexedDB: clearing site data, or losing the device,
 * loses the lot. Export produces a single self-describing JSON file that can be
 * restored into any install.
 */
import { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  Field,
  Input,
  Segmented,
  Stat,
} from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useConfirm, useToast } from '@/components/ui/feedback';
import { useSettings } from '@/state/SettingsProvider';
import { useAnalyticsCorpus, useAllReports, useDocs } from '@/state/queries';
import {
  backupFileName,
  clearAllData,
  exportBackup,
  importBackup,
  validateBackup,
} from '@/db/backup';
import { APP_VERSION, requestPersistentStorage, storageEstimate } from '@/db/db';
import { settingsRepo } from '@/db/repositories';
import { seedCurriculum, seedWeekOne } from '@/db/seed';
import { downloadJson } from '@/lib/download';
import { isStandalone } from '@/components/InstallHint';
import { timeAgo, todayKey } from '@/lib/date';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SettingsPage() {
  const { settings, update } = useSettings();
  const corpus = useAnalyticsCorpus();
  const docs = useDocs();
  const reports = useAllReports();
  const toast = useToast();
  const confirm = useConfirm();
  const fileInput = useRef<HTMLInputElement>(null);

  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void storageEstimate().then(setStorage);
    if (navigator.storage?.persisted) {
      void navigator.storage.persisted().then(setPersisted).catch(() => setPersisted(null));
    }
  }, []);

  const recordCount =
    corpus.problems.length +
    corpus.topics.length +
    corpus.mistakes.length +
    corpus.sessions.length +
    corpus.contests.length +
    corpus.dailyGoals.length +
    corpus.upsolve.length +
    docs.length +
    reports.length;

  const daysSinceBackup =
    settings.lastBackupAt === null
      ? null
      : Math.floor((Date.now() - settings.lastBackupAt) / 86_400_000);

  const backupOverdue =
    settings.backupReminderDays > 0 &&
    recordCount > 0 &&
    (daysSinceBackup === null || daysSinceBackup >= settings.backupReminderDays);

  const exportData = async () => {
    setBusy(true);
    try {
      const backup = await exportBackup();
      downloadJson(backup, backupFileName());
      await update({ lastBackupAt: Date.now() });
      toast('Backup exported', {
        tone: 'success',
        detail: `${Object.values(backup.counts).reduce((a, b) => a + b, 0)} records written to a JSON file.`,
      });
    } catch (error) {
      toast('Export failed', { tone: 'error', detail: String(error) });
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (file: File) => {
    setBusy(true);
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const validation = validateBackup(parsed);

      if (!validation.ok || !validation.file) {
        toast('That file could not be imported', {
          tone: 'error',
          detail: validation.errors[0] ?? 'The file is not a valid backup.',
          durationMs: 10_000,
        });
        return;
      }

      const total = Object.values(validation.counts).reduce((a, b) => a + b, 0);
      const summary = Object.entries(validation.counts)
        .filter(([, count]) => count > 0)
        .map(([name, count]) => `${count} ${name}`)
        .join(', ');

      const replace = await confirm({
        title: 'Replace or merge?',
        message: (
          <div className="space-y-2.5">
            <p>
              This backup holds <span className="font-medium text-text">{total} records</span>
              {summary ? `: ${summary}.` : '.'}
            </p>
            {validation.warnings.length > 0 && (
              <p className="text-warning">{validation.warnings.join(' ')}</p>
            )}
            <p>
              <span className="font-medium text-text">Replace</span> deletes everything currently on
              this device and installs the backup.{' '}
              <span className="font-medium text-text">Cancel</span> then choose Merge to keep both,
              newest version winning per record.
            </p>
          </div>
        ),
        confirmLabel: 'Replace everything',
        cancelLabel: 'Merge instead',
        tone: 'danger',
      });

      const mode = replace ? 'replace' : 'merge';

      if (mode === 'replace') {
        const sure = await confirm({
          title: 'Delete all local data first?',
          message: `Your current ${recordCount} records will be permanently deleted and replaced.`,
          confirmLabel: 'Replace',
          tone: 'danger',
          requireTyping: 'REPLACE',
        });
        if (!sure) return;
      }

      const result = await importBackup(validation.file, mode);
      const imported = Object.values(result.imported).reduce((a, b) => a + b, 0);
      const skipped = Object.values(result.skipped).reduce((a, b) => a + b, 0);

      toast('Backup imported', {
        tone: 'success',
        detail:
          mode === 'merge'
            ? `${imported} records added or updated, ${skipped} already newer here.`
            : `${imported} records restored.`,
        durationMs: 9000,
      });
    } catch (error) {
      toast('Import failed', { tone: 'error', detail: String(error), durationMs: 10_000 });
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const wipe = async () => {
    const first = await confirm({
      title: 'Delete all training data?',
      message: (
        <div className="space-y-2">
          <p>
            All {recordCount} records — problems, mistakes, sessions, contests, reports and documents —
            will be permanently deleted from this device.
          </p>
          <p className="text-negative">This cannot be undone. Export a backup first.</p>
        </div>
      ),
      confirmLabel: 'Continue',
      tone: 'danger',
    });
    if (!first) return;

    const second = await confirm({
      title: 'Are you certain?',
      message: 'There is no recovery from this without a backup file.',
      confirmLabel: 'Delete everything',
      tone: 'danger',
      requireTyping: 'DELETE',
    });
    if (!second) return;

    // Preferences are not "training data" — the confirmation above promises to
    // delete records, so theme, targets and display name are restored after.
    const preferences = settings;
    await clearAllData();
    await settingsRepo.update({
      theme: preferences.theme,
      displayName: preferences.displayName,
      dailyStudyTargetMinutes: preferences.dailyStudyTargetMinutes,
      dailyProblemTarget: preferences.dailyProblemTarget,
      weeklyProblemTarget: preferences.weeklyProblemTarget,
      backupReminderDays: preferences.backupReminderDays,
      autoStartProblemTimer: preferences.autoStartProblemTimer,
      reduceMotion: preferences.reduceMotion,
      lastBackupAt: null,
    });
    await seedCurriculum();
    toast('All training data deleted', {
      tone: 'warning',
      detail: 'Your preferences were kept and the starter curriculum was reinstalled.',
    });
  };

  const installWeekOne = async () => {
    const result = await seedWeekOne(todayKey(), true);
    toast(
      result.daysCreated > 0 ? 'Week 1 plan installed' : 'Every day this week already has a plan',
      {
        tone: result.daysCreated > 0 ? 'success' : 'info',
        detail:
          result.daysCreated > 0
            ? `${result.daysCreated} days planned. Existing days were left untouched.`
            : undefined,
      },
    );
  };

  const enablePersistence = async () => {
    const granted = await requestPersistentStorage();
    setPersisted(granted);
    toast(granted ? 'Persistent storage granted' : 'The browser declined persistent storage', {
      tone: granted ? 'success' : 'warning',
      detail: granted
        ? 'Your data will not be evicted automatically when storage runs low.'
        : 'Your data is still saved, but the browser may evict it under storage pressure. Export backups regularly.',
      durationMs: 9000,
    });
  };

  return (
    <>
      <PageHeader title="Settings" description="Preferences, backups and everything about your data." />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ------------------------------ Backup ----------------------------- */}
        <Card className={backupOverdue ? 'border-warning/40 lg:col-span-2' : 'lg:col-span-2'}>
          <CardHeader
            title="Backup and restore"
            icon="save"
            subtitle="Your data lives only in this browser. A backup is the only copy that survives it."
            action={
              settings.lastBackupAt ? (
                <Badge tone={backupOverdue ? 'warning' : 'positive'}>
                  Last backup {timeAgo(settings.lastBackupAt)}
                </Badge>
              ) : (
                <Badge tone="warning">Never backed up</Badge>
              )
            }
          />
          <CardBody>
            {backupOverdue && (
              <p className="mb-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft/40 px-3 py-2.5 text-[13px] text-text">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-warning" />
                <span>
                  {settings.lastBackupAt === null
                    ? 'You have never exported a backup.'
                    : `Your last backup was ${daysSinceBackup} days ago.`}{' '}
                  Export one now and keep it somewhere off this device.
                </span>
              </p>
            )}

            <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Problems" value={corpus.problems.length} />
              <Stat label="Mistakes" value={corpus.mistakes.length} />
              <Stat label="Documents" value={docs.length} />
              <Stat label="Total records" value={recordCount} tone="accent" />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon="download" onClick={() => void exportData()} disabled={busy}>
                Export all data (JSON)
              </Button>
              <Button
                variant="secondary"
                icon="upload"
                onClick={() => fileInput.current?.click()}
                disabled={busy}
              >
                Import a backup
              </Button>
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void importFile(file);
                }}
              />
            </div>

            <div className="mt-4 space-y-2 border-t border-border pt-4 text-[13px] text-muted">
              <p className="flex items-start gap-2">
                <Icon name="info" size={14} className="mt-0.5 shrink-0 text-dim" />
                <span>
                  The export is a plain JSON file containing every record. Importing offers{' '}
                  <span className="text-text">Replace</span> (a true restore) or{' '}
                  <span className="text-text">Merge</span> (keeps both sides, newest edit wins per
                  record).
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Icon name="shield" size={14} className="mt-0.5 shrink-0 text-dim" />
                <span>
                  Nothing is ever uploaded anywhere. There is no account and no server — which also
                  means no one can recover your data for you.
                </span>
              </p>
            </div>

            <div className="mt-4">
              <Field label="Remind me to back up after" hint="Days without an export. Set 0 to turn the reminder off.">
                <Input
                  type="number"
                  min={0}
                  max={365}
                  inputMode="numeric"
                  value={settings.backupReminderDays}
                  onChange={(e) => void update({ backupReminderDays: Math.max(0, Number(e.target.value)) })}
                  className="max-w-32"
                />
              </Field>
            </div>
          </CardBody>
        </Card>

        {/* ---------------------------- Appearance --------------------------- */}
        <Card>
          <CardHeader title="Appearance" icon="sun" />
          <CardBody className="space-y-4">
            <Field label="Theme">
              <Segmented
                value={settings.theme}
                onChange={(theme) => void update({ theme })}
                ariaLabel="Theme"
                options={[
                  { value: 'dark', label: 'Dark', icon: 'moon' },
                  { value: 'light', label: 'Light', icon: 'sun' },
                  { value: 'system', label: 'System', icon: 'monitor' },
                ]}
              />
            </Field>

            <Checkbox
              checked={settings.reduceMotion}
              onChange={(e) => void update({ reduceMotion: e.target.checked })}
              label="Reduce motion"
            />

            <Field label="Your name" hint="Used on the dashboard and in exported documents. Optional.">
              <Input
                value={settings.displayName}
                onChange={(e) => void update({ displayName: e.target.value })}
                placeholder="Optional"
              />
            </Field>
          </CardBody>
        </Card>

        {/* ------------------------------ Targets ---------------------------- */}
        <Card>
          <CardHeader title="Default targets" icon="target" subtitle="Used when a new day is planned." />
          <CardBody className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Daily study" hint="minutes">
                <Input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={settings.dailyStudyTargetMinutes}
                  onChange={(e) =>
                    void update({ dailyStudyTargetMinutes: Math.max(0, Number(e.target.value)) })
                  }
                />
              </Field>
              <Field label="Daily problems">
                <Input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={settings.dailyProblemTarget}
                  onChange={(e) => void update({ dailyProblemTarget: Math.max(0, Number(e.target.value)) })}
                />
              </Field>
            </div>
            <Field label="Weekly problem goal" hint="Shown as context in reports.">
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={settings.weeklyProblemTarget}
                onChange={(e) => void update({ weeklyProblemTarget: Math.max(0, Number(e.target.value)) })}
                className="max-w-32"
              />
            </Field>
            <Checkbox
              checked={settings.autoStartProblemTimer}
              onChange={(e) => void update({ autoStartProblemTimer: e.target.checked })}
              label="Start a timer automatically when logging a new problem with no time recorded"
            />
          </CardBody>
        </Card>

        {/* ---------------------------- Curriculum --------------------------- */}
        <Card>
          <CardHeader title="Training plan" icon="calendar" />
          <CardBody className="space-y-3">
            <p className="text-[13px] text-muted">
              Install the seven-day Week 1 plan into the current week. Days that already have a plan are
              never overwritten, and nothing is marked as completed.
            </p>
            <Button variant="secondary" icon="sparkles" onClick={() => void installWeekOne()}>
              Install Week 1 plan
            </Button>
            <div className="border-t border-border pt-3">
              <p className="text-[13px] text-muted">
                Reinstall the starter curriculum if you deleted topics and want them back. Existing
                topics are left alone.
              </p>
              <Button
                className="mt-2"
                variant="ghost"
                icon="layers"
                onClick={async () => {
                  await seedCurriculum();
                  toast('Curriculum checked', { detail: 'Missing starter topics were restored.' });
                }}
              >
                Restore starter topics
              </Button>
            </div>
          </CardBody>
        </Card>

        {/* ------------------------------ Storage ---------------------------- */}
        <Card>
          <CardHeader title="Storage" icon="shield" subtitle="Where your data actually is." />
          <CardBody className="space-y-3">
            <dl className="space-y-2 text-[13px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">Location</dt>
                <dd className="text-right text-text">IndexedDB · geoi-training-os</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">Origin</dt>
                <dd className="truncate text-right text-text">
                  {typeof location !== 'undefined' ? location.origin : '—'}
                </dd>
              </div>
              {storage && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">Used</dt>
                  <dd className="nums text-right text-text">
                    {formatBytes(storage.usage)}
                    {storage.quota > 0 && (
                      <span className="text-dim"> of {formatBytes(storage.quota)} available</span>
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">Eviction protection</dt>
                <dd className="text-right">
                  {persisted === null ? (
                    <span className="text-dim">unknown</span>
                  ) : persisted ? (
                    <Badge tone="positive">Granted</Badge>
                  ) : (
                    <Badge tone="warning">Not granted</Badge>
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">Installed as an app</dt>
                <dd className="text-right">
                  {isStandalone() ? <Badge tone="positive">Yes</Badge> : <span className="text-dim">No</span>}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">App version</dt>
                <dd className="nums text-right text-text">{APP_VERSION}</dd>
              </div>
            </dl>

            {persisted !== true && (
              <Button variant="secondary" icon="shield" onClick={() => void enablePersistence()}>
                Ask for persistent storage
              </Button>
            )}
          </CardBody>
        </Card>

        {/* ---------------------------- Danger zone -------------------------- */}
        <Card className="border-negative/30 lg:col-span-2">
          <CardHeader
            title="Danger zone"
            icon="alert"
            subtitle="Irreversible. Export a backup before touching anything here."
          />
          <CardBody>
            <Button variant="danger" icon="trash" onClick={() => void wipe()} disabled={busy}>
              Delete all training data
            </Button>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
