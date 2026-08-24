/**
 * Create / edit a mistake entry.
 *
 * The four prose fields are the point of the whole section: what happened, why
 * it happened, what was actually correct, and what will stop it recurring. A
 * category alone is a tally; these four turn it into something you can learn
 * from.
 */
import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button, Checkbox, Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/feedback';
import { mistakesRepo } from '@/db/repositories';
import { makeMistake } from '@/domain/factories';
import {
  MISTAKE_CATEGORIES,
  MISTAKE_CATEGORY_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
  type Mistake,
  type MistakeCategory,
  type Problem,
  type Severity,
  type Topic,
} from '@/domain/types';
import { todayKey } from '@/lib/date';

export interface MistakeFormProps {
  open: boolean;
  onClose: () => void;
  mistake?: Mistake | null;
  topics: Topic[];
  problems: Problem[];
  defaults?: Partial<Mistake>;
}

export function MistakeForm({ open, onClose, mistake, topics, problems, defaults }: MistakeFormProps) {
  const toast = useToast();
  const [draft, setDraft] = useState<Mistake>(() => mistake ?? makeMistake(defaults));

  useEffect(() => {
    if (!open) return;
    setDraft(mistake ?? makeMistake({ date: todayKey(), ...defaults }));
  }, [open, mistake, defaults]);

  const set = <K extends keyof Mistake>(key: K, value: Mistake[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (!draft.description.trim()) {
      toast('აღწერე, რა არ გამოვიდა', {
        tone: 'error',
        detail: 'A category on its own will not remind you of anything in a month.',
      });
      return;
    }
    await mistakesRepo.put({ ...draft, description: draft.description.trim() });
    toast(mistake ? 'შეცდომა განახლდა' : 'შეცდომა ჩაიწერა');
    onClose();
  };

  // Linking a problem defaults the topic to that problem's topic.
  const onProblemChange = (problemId: string) => {
    const problem = problems.find((p) => p.id === problemId);
    setDraft((current) => ({
      ...current,
      problemId: problemId || null,
      topicId: problem?.topicId ?? current.topicId,
      date: problem?.dateAttempted ?? current.date,
    }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mistake ? 'შეცდომის რედაქტირება' : 'შეცდომის ჩაწერა'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            გაუქმება
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            {mistake ? 'ცვლილებების შენახვა' : 'შეცდომის ჩაწერა'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="კატეგორია" required>
            <Select
              value={draft.category}
              onChange={(e) => set('category', e.target.value as MistakeCategory)}
            >
              {MISTAKE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {MISTAKE_CATEGORY_LABELS[category]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="სიმძიმე" hint="რამდენად ძვირი დაგიჯდა?">
            <Select value={draft.severity} onChange={(e) => set('severity', e.target.value as Severity)}>
              {SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>
                  {SEVERITY_LABELS[severity]}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="თარიღი">
            <Input type="date" value={draft.date} onChange={(e) => set('date', e.target.value || todayKey())} />
          </Field>

          <Field label="თემა">
            <Select value={draft.topicId ?? ''} onChange={(e) => set('topicId', e.target.value || null)}>
              <option value="">თემის გარეშე</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="დაკავშირებული ამოცანა" className="sm:col-span-2">
            <Select value={draft.problemId ?? ''} onChange={(e) => onProblemChange(e.target.value)}>
              <option value="">ამოცანას არ უკავშირდება</option>
              {problems.slice(0, 200).map((problem) => (
                <option key={problem.id} value={problem.id}>
                  {problem.title}
                  {problem.source ? ` · ${problem.source}` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="რა არ გამოვიდა" required>
          <Textarea
            rows={2}
            value={draft.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="int გამოვიყენე ჯამისთვის, რომელიც 10^18-ს აღწევს."
            autoFocus
          />
        </Field>

        <Field label="რატომ მოხდა" hint="ნამდვილი მიზეზი და არა „უყურადღებო ვიყავი“.">
          <Textarea
            rows={2}
            value={draft.cause}
            onChange={(e) => set('cause', e.target.value)}
            placeholder="ტიპის არჩევამდე n-ის შეზღუდვა საერთოდ არ შემიმოწმებია."
          />
        </Field>

        <Field label="სწორი მსჯელობა">
          <Textarea
            rows={2}
            value={draft.correction}
            onChange={(e) => set('correction', e.target.value)}
            placeholder="n ≤ 10^5 და a_i ≤ 10^9, ანუ ჯამი 10^14-ს აღწევს — long long."
          />
        </Field>

        <Field label="როგორ ავიცილებ თავიდან შემდეგში" hint="აქციე წესად, რომლის დაცვასაც ნამდვილად შეძლებ.">
          <Textarea
            rows={2}
            value={draft.prevention}
            onChange={(e) => set('prevention', e.target.value)}
            placeholder="კოდის წერამდე წაიკითხე შეზღუდვები და ქაღალდზე დაწერე მაქსიმალური შესაძლო ჯამი."
          />
        </Field>

        <Checkbox
          checked={draft.resolved}
          onChange={(e) =>
            setDraft((current) => ({
              ...current,
              resolved: e.target.checked,
              resolvedAt: e.target.checked ? Date.now() : null,
            }))
          }
          label="გავიაზრე და მაქვს წესი, რომ აღარ გავიმეორო"
        />
      </div>
    </Modal>
  );
}
