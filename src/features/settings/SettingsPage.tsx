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
      toast('სარეზერვო ასლი გატანილია', {
        tone: 'success',
        detail: `${Object.values(backup.counts).reduce((a, b) => a + b, 0)} records written to a JSON file.`,
      });
    } catch (error) {
      toast('ექსპორტი ვერ მოხერხდა', { tone: 'error', detail: String(error) });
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
        toast('ეს ფაილი ვერ ჩაიტვირთა', {
          tone: 'error',
          detail: validation.errors[0] ?? 'ფაილი სწორი სარეზერვო ასლი არ არის.',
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
        title: 'ჩავანაცვლოთ თუ გავაერთიანოთ?',
        message: (
          <div className="space-y-2.5">
            <p>
              ეს სარეზერვო ასლი შეიცავს <span className="font-medium text-text">{total} ჩანაწერს</span>
              {summary ? `: ${summary}.` : '.'}
            </p>
            {validation.warnings.length > 0 && (
              <p className="text-warning">{validation.warnings.join(' ')}</p>
            )}
            <p>
              <span className="font-medium text-text">ჩანაცვლება</span> წაშლის ყველაფერს, რაც ამჟამად ამ
              მოწყობილობაზეა, და ჩატვირთავს სარეზერვო ასლს.{' '}
              <span className="font-medium text-text">გაუქმება</span>, შემდეგ კი გაერთიანება ორივეს
              შეინარჩუნებს — ყოველ ჩანაწერზე უახლესი ვერსია იმარჯვებს.
            </p>
          </div>
        ),
        confirmLabel: 'ყველაფრის ჩანაცვლება',
        cancelLabel: 'სამაგიეროდ გაერთიანება',
        tone: 'danger',
      });

      const mode = replace ? 'replace' : 'merge';

      if (mode === 'replace') {
        const sure = await confirm({
          title: 'ჯერ წავშალოთ ყველა ლოკალური მონაცემი?',
          message: `შენი ამჟამინდელი ${recordCount} ჩანაწერი სამუდამოდ წაიშლება და ჩანაცვლდება.`,
          confirmLabel: 'ჩანაცვლება',
          tone: 'danger',
          requireTyping: 'REPLACE',
        });
        if (!sure) return;
      }

      const result = await importBackup(validation.file, mode);
      const imported = Object.values(result.imported).reduce((a, b) => a + b, 0);
      const skipped = Object.values(result.skipped).reduce((a, b) => a + b, 0);

      toast('სარეზერვო ასლი ჩაიტვირთა', {
        tone: 'success',
        detail:
          mode === 'merge'
            ? `${imported} ჩანაწერი დაემატა ან განახლდა, ${skipped} აქ უკვე უფრო ახალია.`
            : `${imported} ჩანაწერი აღდგა.`,
        durationMs: 9000,
      });
    } catch (error) {
      toast('იმპორტი ვერ მოხერხდა', { tone: 'error', detail: String(error), durationMs: 10_000 });
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const wipe = async () => {
    const first = await confirm({
      title: 'წავშალოთ ყველა სასწავლო მონაცემი?',
      message: (
        <div className="space-y-2">
          <p>
            ყველა {recordCount} ჩანაწერი — ამოცანები, შეცდომები, სესიები, ტურნირები, ანგარიშები და
            დოკუმენტები — სამუდამოდ წაიშლება ამ მოწყობილობიდან.
          </p>
          <p className="text-negative">ამის დაბრუნება შეუძლებელია. ჯერ გააკეთე სარეზერვო ასლი.</p>
        </div>
      ),
      confirmLabel: 'გაგრძელება',
      tone: 'danger',
    });
    if (!first) return;

    const second = await confirm({
      title: 'დარწმუნებული ხარ?',
      message: 'სარეზერვო ასლის გარეშე ამის აღდგენა შეუძლებელია.',
      confirmLabel: 'ყველაფრის წაშლა',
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
    toast('ყველა სასწავლო მონაცემი წაიშალა', {
      tone: 'warning',
      detail: 'შენი პარამეტრები შენარჩუნდა და საწყისი სასწავლო გეგმა ხელახლა დაინსტალირდა.',
    });
  };

  const installWeekOne = async () => {
    const result = await seedWeekOne(todayKey(), true);
    toast(
      result.daysCreated > 0 ? '1-ლი კვირის გეგმა დაინსტალირდა' : 'ამ კვირის ყველა დღეს უკვე აქვს გეგმა',
      {
        tone: result.daysCreated > 0 ? 'success' : 'info',
        detail:
          result.daysCreated > 0
            ? `დაიგეგმა ${result.daysCreated} დღე. უკვე არსებული დღეები ხელუხლებელი დარჩა.`
            : undefined,
      },
    );
  };

  const enablePersistence = async () => {
    const granted = await requestPersistentStorage();
    setPersisted(granted);
    toast(granted ? 'მუდმივი საცავი დაშვებულია' : 'ბრაუზერმა მუდმივი საცავი უარყო', {
      tone: granted ? 'success' : 'warning',
      detail: granted
        ? 'შენი მონაცემები ავტომატურად არ წაიშლება, როცა მეხსიერება შემცირდება.'
        : 'შენი მონაცემები მაინც ინახება, მაგრამ ბრაუზერმა შეიძლება წაშალოს მეხსიერების სიმცირისას. რეგულარულად გააკეთე სარეზერვო ასლი.',
      durationMs: 9000,
    });
  };

  return (
    <>
      <PageHeader title="პარამეტრები" description="პარამეტრები, სარეზერვო ასლები და ყველაფერი შენს მონაცემებზე." />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ------------------------------ Backup ----------------------------- */}
        <Card className={backupOverdue ? 'border-warning/40 lg:col-span-2' : 'lg:col-span-2'}>
          <CardHeader
            title="სარეზერვო ასლი და აღდგენა"
            icon="save"
            subtitle="შენი მონაცემები მხოლოდ ამ ბრაუზერშია. სარეზერვო ასლი ერთადერთი ასლია, რომელიც მას გადაურჩება."
            action={
              settings.lastBackupAt ? (
                <Badge tone={backupOverdue ? 'warning' : 'positive'}>
                  ბოლო ასლი {timeAgo(settings.lastBackupAt)}
                </Badge>
              ) : (
                <Badge tone="warning">ასლი არასოდეს გაკეთებულა</Badge>
              )
            }
          />
          <CardBody>
            {backupOverdue && (
              <p className="mb-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning-soft/40 px-3 py-2.5 text-[13px] text-text">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-warning" />
                <span>
                  {settings.lastBackupAt === null
                    ? 'სარეზერვო ასლი არასოდეს გაგიტანია.'
                    : `ბოლო სარეზერვო ასლი ${daysSinceBackup} დღის წინ გააკეთე.`}{' '}
                  გააკეთე ახლა და შეინახე ამ მოწყობილობის გარეთ.
                </span>
              </p>
            )}

            <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="ამოცანები" value={corpus.problems.length} />
              <Stat label="შეცდომები" value={corpus.mistakes.length} />
              <Stat label="დოკუმენტები" value={docs.length} />
              <Stat label="სულ ჩანაწერი" value={recordCount} tone="accent" />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon="download" onClick={() => void exportData()} disabled={busy}>
                ყველა მონაცემის გატანა (JSON)
              </Button>
              <Button
                variant="secondary"
                icon="upload"
                onClick={() => fileInput.current?.click()}
                disabled={busy}
              >
                სარეზერვო ასლის ჩატვირთვა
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
                  ექსპორტი ჩვეულებრივი JSON ფაილია და ყველა ჩანაწერს შეიცავს. იმპორტი გთავაზობს{' '}
                  <span className="text-text">ჩანაცვლებას</span> (ნამდვილი აღდგენა) ან{' '}
                  <span className="text-text">გაერთიანებას</span> (ორივე მხარეს ინარჩუნებს, ყოველ
                  ჩანაწერზე უახლესი ცვლილება იმარჯვებს).
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Icon name="shield" size={14} className="mt-0.5 shrink-0 text-dim" />
                <span>
                  არაფერი არსად იტვირთება. არ არსებობს არც ანგარიში და არც სერვერი — რაც იმასაც
                  ნიშნავს, რომ შენს მონაცემებს ვერავინ აღგიდგენს.
                </span>
              </p>
            </div>

            <div className="mt-4">
              <Field label="შემახსენე სარეზერვო ასლი" hint="დღეები ექსპორტის გარეშე. 0 შეხსენებას გამორთავს.">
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
          <CardHeader title="იერსახე" icon="sun" />
          <CardBody className="space-y-4">
            <Field label="თემა (გაფორმება)">
              <Segmented
                value={settings.theme}
                onChange={(theme) => void update({ theme })}
                ariaLabel="გაფორმების თემა"
                options={[
                  { value: 'dark', label: 'მუქი', icon: 'moon' },
                  { value: 'light', label: 'ღია', icon: 'sun' },
                  { value: 'system', label: 'სისტემური', icon: 'monitor' },
                ]}
              />
            </Field>

            <Checkbox
              checked={settings.reduceMotion}
              onChange={(e) => void update({ reduceMotion: e.target.checked })}
              label="ანიმაციების შემცირება"
            />

            <Field label="შენი სახელი" hint="გამოიყენება მთავარ გვერდზე და გატანილ დოკუმენტებში. სურვილისამებრ.">
              <Input
                value={settings.displayName}
                onChange={(e) => void update({ displayName: e.target.value })}
                placeholder="სურვილისამებრ"
              />
            </Field>
          </CardBody>
        </Card>

        {/* ------------------------------ Targets ---------------------------- */}
        <Card>
          <CardHeader title="ნაგულისხმევი მიზნები" icon="target" subtitle="გამოიყენება ახალი დღის დაგეგმვისას." />
          <CardBody className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="დღიური სწავლა" hint="წუთი">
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
              <Field label="დღიური ამოცანები">
                <Input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={settings.dailyProblemTarget}
                  onChange={(e) => void update({ dailyProblemTarget: Math.max(0, Number(e.target.value)) })}
                />
              </Field>
            </div>
            <Field label="კვირის ამოცანების მიზანი" hint="ანგარიშებში კონტექსტად ჩანს.">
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
              label="ავტომატურად ჩართე ტაიმერი, როცა ახალ ამოცანას ამატებ და დრო არ არის მითითებული"
            />
          </CardBody>
        </Card>

        {/* ---------------------------- Curriculum --------------------------- */}
        <Card>
          <CardHeader title="სასწავლო გეგმა" icon="calendar" />
          <CardBody className="space-y-3">
            <p className="text-[13px] text-muted">
              ჩატვირთე შვიდდღიანი 1-ლი კვირის გეგმა მიმდინარე კვირაში. დღეები, რომლებსაც უკვე აქვს გეგმა,
              never overwritten, and nothing is marked as completed.
            </p>
            <Button variant="secondary" icon="sparkles" onClick={() => void installWeekOne()}>
              Install Week 1 plan
            </Button>
            <div className="border-t border-border pt-3">
              <p className="text-[13px] text-muted">
                ხელახლა ჩატვირთე საწყისი სასწავლო გეგმა, თუ თემები წაშალე და დაბრუნება გინდა. არსებული
                თემები ხელუხლებელი რჩება.
              </p>
              <Button
                className="mt-2"
                variant="ghost"
                icon="layers"
                onClick={async () => {
                  await seedCurriculum();
                  toast('სასწავლო გეგმა შემოწმდა', { detail: 'დაკარგული საწყისი თემები აღდგა.' });
                }}
              >
                საწყისი თემების აღდგენა
              </Button>
            </div>
          </CardBody>
        </Card>

        {/* ------------------------------ Storage ---------------------------- */}
        <Card>
          <CardHeader title="საცავი" icon="shield" subtitle="სად ინახება სინამდვილეში შენი მონაცემები." />
          <CardBody className="space-y-3">
            <dl className="space-y-2 text-[13px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">მდებარეობა</dt>
                <dd className="text-right text-text">IndexedDB · geoi-training-os</dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">წყარო (origin)</dt>
                <dd className="truncate text-right text-text">
                  {typeof location !== 'undefined' ? location.origin : '—'}
                </dd>
              </div>
              {storage && (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted">გამოყენებული</dt>
                  <dd className="nums text-right text-text">
                    {formatBytes(storage.usage)}
                    {storage.quota > 0 && (
                      <span className="text-dim"> ხელმისაწვდომი {formatBytes(storage.quota)}-დან</span>
                    )}
                  </dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">წაშლისგან დაცვა</dt>
                <dd className="text-right">
                  {persisted === null ? (
                    <span className="text-dim">უცნობია</span>
                  ) : persisted ? (
                    <Badge tone="positive">დაშვებულია</Badge>
                  ) : (
                    <Badge tone="warning">არ არის დაშვებული</Badge>
                  )}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">დაინსტალირებულია აპლიკაციად</dt>
                <dd className="text-right">
                  {isStandalone() ? <Badge tone="positive">დიახ</Badge> : <span className="text-dim">არა</span>}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-muted">აპლიკაციის ვერსია</dt>
                <dd className="nums text-right text-text">{APP_VERSION}</dd>
              </div>
            </dl>

            {persisted !== true && (
              <Button variant="secondary" icon="shield" onClick={() => void enablePersistence()}>
                მუდმივი საცავის მოთხოვნა
              </Button>
            )}
          </CardBody>
        </Card>

        {/* ---------------------------- Danger zone -------------------------- */}
        <Card className="border-negative/30 lg:col-span-2">
          <CardHeader
            title="საშიში ზონა"
            icon="alert"
            subtitle="შეუქცევადია. სანამ აქ რამეს შეეხები, გააკეთე სარეზერვო ასლი."
          />
          <CardBody>
            <Button variant="danger" icon="trash" onClick={() => void wipe()} disabled={busy}>
              ყველა სასწავლო მონაცემის წაშლა
            </Button>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
