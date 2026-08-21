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
      toast('Describe what went wrong', {
        tone: 'error',
        detail: 'A category on its own will not remind you of anything in a month.',
      });
      return;
    }
    await mistakesRepo.put({ ...draft, description: draft.description.trim() });
    toast(mistake ? 'Mistake updated' : 'Mistake recorded');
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
      title={mistake ? 'Edit mistake' : 'Record a mistake'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            {mistake ? 'Save changes' : 'Record mistake'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category" required>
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

          <Field label="Severity" hint="How much did it cost you?">
            <Select value={draft.severity} onChange={(e) => set('severity', e.target.value as Severity)}>
              {SEVERITIES.map((severity) => (
                <option key={severity} value={severity}>
                  {severity[0]!.toUpperCase() + severity.slice(1)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Date">
            <Input type="date" value={draft.date} onChange={(e) => set('date', e.target.value || todayKey())} />
          </Field>

          <Field label="Topic">
            <Select value={draft.topicId ?? ''} onChange={(e) => set('topicId', e.target.value || null)}>
              <option value="">No topic</option>
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Related problem" className="sm:col-span-2">
            <Select value={draft.problemId ?? ''} onChange={(e) => onProblemChange(e.target.value)}>
              <option value="">Not linked to a problem</option>
              {problems.slice(0, 200).map((problem) => (
                <option key={problem.id} value={problem.id}>
                  {problem.title}
                  {problem.source ? ` · ${problem.source}` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="What went wrong" required>
          <Textarea
            rows={2}
            value={draft.description}
            onChange={(e) => set('description', e.target.value)}
            placeholder="Used int for a sum that reaches 10^18."
            autoFocus
          />
        </Field>

        <Field label="Why it happened" hint="The real reason, not 'I was careless'.">
          <Textarea
            rows={2}
            value={draft.cause}
            onChange={(e) => set('cause', e.target.value)}
            placeholder="I never checked the constraint on n before choosing the type."
          />
        </Field>

        <Field label="The correct reasoning">
          <Textarea
            rows={2}
            value={draft.correction}
            onChange={(e) => set('correction', e.target.value)}
            placeholder="n ≤ 10^5 and a_i ≤ 10^9, so the sum reaches 10^14 — long long."
          />
        </Field>

        <Field label="How I will avoid it next time" hint="Make it a rule you can actually follow.">
          <Textarea
            rows={2}
            value={draft.prevention}
            onChange={(e) => set('prevention', e.target.value)}
            placeholder="Read the constraints and write the maximum possible sum on paper before coding."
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
          label="I understand this and have a rule to prevent it"
        />
      </div>
    </Modal>
  );
}
