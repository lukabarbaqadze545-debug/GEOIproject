/**
 * Create / edit a problem.
 *
 * The form is deliberately two-tier: the top block is what you fill in during a
 * session (title, source, topic, result, time), and the "What went wrong"
 * block is what you fill in afterwards. Logging a mistake from here writes a
 * real Mistake Book entry rather than free text, so it feeds the analytics.
 */
import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button, Checkbox, Field, Input, SectionLabel, Select, Textarea } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/feedback';
import { mistakesRepo, problemsRepo, topicsRepo } from '@/db/repositories';
import { makeMistake, makeProblem } from '@/domain/factories';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  MISTAKE_CATEGORIES,
  MISTAKE_CATEGORY_LABELS,
  PROBLEM_RESULTS,
  PROBLEM_RESULT_LABELS,
  type MistakeCategory,
  type Problem,
  type Topic,
} from '@/domain/types';
import { todayKey } from '@/lib/date';
import { useSettings } from '@/state/SettingsProvider';
import { useTimerContext } from '@/state/TimerProvider';
import { formatDuration, parseDuration, secondsToMinutes } from '@/lib/time';

export interface ProblemFormProps {
  open: boolean;
  onClose: () => void;
  /** Existing problem to edit; omit to create. */
  problem?: Problem | null;
  topics: Topic[];
  /** Pre-fills a new problem (used by the upsolve queue and contest review). */
  defaults?: Partial<Problem>;
  onSaved?: (problem: Problem) => void;
}

// Judge names are proper nouns and stay as they are; only "Other" is copy.
const COMMON_SOURCES = ['Codeforces', 'AtCoder', 'eolymp', 'USACO', 'CSES', 'Codechef', 'acm.timus', 'სხვა'];

export function ProblemForm({ open, onClose, problem, topics, defaults, onSaved }: ProblemFormProps) {
  const toast = useToast();
  const { settings } = useSettings();
  const { startFor } = useTimerContext();
  const [draft, setDraft] = useState<Problem>(() => problem ?? makeProblem(defaults));
  const [timeInput, setTimeInput] = useState('');
  const [logMistake, setLogMistake] = useState(false);
  const [mistakeCategory, setMistakeCategory] = useState<MistakeCategory>('implementation_bug');
  const [mistakeText, setMistakeText] = useState('');
  const [saving, setSaving] = useState(false);

  // Reset the draft whenever the modal opens for a different record.
  useEffect(() => {
    if (!open) return;
    const next = problem ?? makeProblem({ dateAttempted: todayKey(), ...defaults });
    setDraft(next);
    setTimeInput(next.timeSpentSeconds ? String(secondsToMinutes(next.timeSpentSeconds)) : '');
    setLogMistake(false);
    setMistakeText('');
    setMistakeCategory('implementation_bug');
  }, [open, problem, defaults]);

  const set = <K extends keyof Problem>(key: K, value: Problem[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (!draft.title.trim()) {
      toast('სათაური აუცილებელია', { tone: 'error', detail: 'მის გარეშე ამოცანას მოგვიანებით ვერ იცნობ.' });
      return;
    }
    setSaving(true);
    try {
      const parsedTime = timeInput.trim() ? parseDuration(timeInput) : 0;
      const saved = await problemsRepo.put({
        ...draft,
        title: draft.title.trim(),
        source: draft.source.trim(),
        url: draft.url.trim(),
        timeSpentSeconds: parsedTime ?? draft.timeSpentSeconds,
      });

      if (draft.topicId) await topicsRepo.markPracticed(draft.topicId, draft.dateAttempted);

      if (logMistake && mistakeText.trim()) {
        await mistakesRepo.put(
          makeMistake({
            date: draft.dateAttempted,
            category: mistakeCategory,
            problemId: saved.id,
            topicId: draft.topicId,
            description: mistakeText.trim(),
          }),
        );
      }

      // Starting the timer only makes sense for a brand-new problem that has
      // no time on it yet — you are about to sit down and solve it.
      const shouldStartTimer =
        !problem && settings.autoStartProblemTimer && saved.timeSpentSeconds === 0;
      if (shouldStartTimer) {
        await startFor({
          kind: 'problem',
          label: saved.title,
          problemId: saved.id,
          topicId: saved.topicId,
        });
      }

      toast(problem ? 'ამოცანა განახლდა' : 'ამოცანა დაემატა', {
        tone: 'success',
        detail: shouldStartTimer
          ? 'ტაიმერი ჩაირთო.'
          : logMistake && mistakeText.trim()
            ? 'A mistake entry was created too.'
            : undefined,
      });
      onSaved?.(saved);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const grouped = topics.reduce<Record<string, Topic[]>>((acc, topic) => {
    (acc[topic.category] ??= []).push(topic);
    return acc;
  }, {});

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={problem ? 'ამოცანის რედაქტირება' : 'ამოცანის დამატება'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            გაუქმება
          </Button>
          <Button variant="primary" onClick={() => void save()} disabled={saving}>
            {problem ? 'ცვლილებების შენახვა' : 'ამოცანის დამატება'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="სათაური" required className="sm:col-span-2">
            <Input
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="მაგ. Watermelon"
              autoFocus
            />
          </Field>

          <Field label="წყარო">
            <Input
              value={draft.source}
              onChange={(e) => set('source', e.target.value)}
              placeholder="Codeforces"
              list="problem-sources"
            />
            <datalist id="problem-sources">
              {COMMON_SOURCES.map((source) => (
                <option key={source} value={source} />
              ))}
            </datalist>
          </Field>

          <Field label="ბმული">
            <Input
              type="url"
              inputMode="url"
              value={draft.url}
              onChange={(e) => set('url', e.target.value)}
              placeholder="https://codeforces.com/problemset/problem/4/A"
            />
          </Field>

          <Field label="თემა">
            <Select value={draft.topicId ?? ''} onChange={(e) => set('topicId', e.target.value || null)}>
              <option value="">თემის გარეშე</option>
              {Object.entries(grouped).map(([category, list]) => (
                <optgroup key={category} label={category}>
                  {list.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>

          <Field label="ქვეთემა" hint="სურვილისამებრ, მაგ. ორი მაჩვენებელი">
            <Input value={draft.subtopic} onChange={(e) => set('subtopic', e.target.value)} />
          </Field>

          <Field label="სირთულე">
            <Select
              value={draft.difficulty}
              onChange={(e) => set('difficulty', e.target.value as Problem['difficulty'])}
            >
              {DIFFICULTIES.map((difficulty) => (
                <option key={difficulty} value={difficulty}>
                  {DIFFICULTY_LABELS[difficulty]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="შემმოწმებლის რეიტინგი" hint="სურვილისამებრ, მაგ. 1200">
            <Input
              type="number"
              inputMode="numeric"
              value={draft.rating ?? ''}
              onChange={(e) => set('rating', e.target.value ? Number(e.target.value) : null)}
              placeholder="—"
            />
          </Field>

          <Field label="მცდელობის თარიღი">
            <Input
              type="date"
              value={draft.dateAttempted}
              onChange={(e) => set('dateAttempted', e.target.value || todayKey())}
            />
          </Field>

          <Field label="დახარჯული დრო" hint="წუთები, ან 1h30 / 1:30">
            <Input
              value={timeInput}
              onChange={(e) => setTimeInput(e.target.value)}
              placeholder={draft.timeSpentSeconds ? formatDuration(draft.timeSpentSeconds) : '45'}
              inputMode="numeric"
            />
          </Field>

          <Field label="შედეგი" className="sm:col-span-2">
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {PROBLEM_RESULTS.map((result) => (
                <label
                  key={result}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
                    draft.result === result
                      ? 'border-accent bg-accent-soft/40 text-text'
                      : 'border-border bg-surface-2 text-muted hover:border-border-strong'
                  }`}
                >
                  <input
                    type="radio"
                    name="problem-result"
                    className="accent-[var(--accent)]"
                    checked={draft.result === result}
                    onChange={() => set('result', result)}
                  />
                  {PROBLEM_RESULT_LABELS[result]}
                </label>
              ))}
            </div>
          </Field>
        </div>

        <div>
          <SectionLabel className="mb-2.5">მცდელობის დეტალები</SectionLabel>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="მცდელობები">
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={draft.attempts}
                onChange={(e) => set('attempts', Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Field label="არასწორი პასუხი">
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={draft.wrongAnswers}
                onChange={(e) => set('wrongAnswers', Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Field label="TLE">
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={draft.timeLimitExceeded}
                onChange={(e) => set('timeLimitExceeded', Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Field label="შეცდომა კოდში">
              <Input
                type="number"
                min={0}
                inputMode="numeric"
                value={draft.implementationMistakes}
                onChange={(e) => set('implementationMistakes', Math.max(0, Number(e.target.value)))}
              />
            </Field>
          </div>
        </div>

        <div className="space-y-3">
          <Field label="გამოტანილი დასკვნა" hint="ერთი წინადადება, რომელსაც შემდეგი მსგავსი ამოცანის წინ ეტყოდი საკუთარ თავს.">
            <Textarea
              rows={2}
              value={draft.lesson}
              onChange={(e) => set('lesson', e.target.value)}
              placeholder="გაგზავნამდე შეამოწმე n = 1 შემთხვევა."
            />
          </Field>

          <Field label="ჩანაწერები">
            <Textarea
              rows={3}
              value={draft.notes}
              onChange={(e) => set('notes', e.target.value)}
              placeholder="მიდგომა, სირთულე, რაში იყო ხრიკი…"
            />
          </Field>

          <Checkbox
            checked={draft.needsRevision}
            onChange={(e) => set('needsRevision', e.target.checked)}
            label="მონიშნე გასამეორებლად"
          />
        </div>

        <div className="rounded-xl border border-border bg-surface-2 p-3.5">
          <Checkbox
            checked={logMistake}
            onChange={(e) => setLogMistake(e.target.checked)}
            label="დაამატე შეცდომების ჟურნალშიც"
          />
          {logMistake && (
            <div className="mt-3 space-y-3">
              <Field label="კატეგორია">
                <Select
                  value={mistakeCategory}
                  onChange={(e) => setMistakeCategory(e.target.value as MistakeCategory)}
                >
                  {MISTAKE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {MISTAKE_CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="რა არ გამოვიდა" hint="მიზეზსა და გამოსწორებას მოგვიანებით შეცდომების ჟურნალში შეავსებ.">
                <Textarea
                  rows={2}
                  value={mistakeText}
                  onChange={(e) => setMistakeText(e.target.value)}
                  placeholder="int გამოვიყენე, სადაც ჯამი გადაივსება."
                />
              </Field>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
