/**
 * Create or edit a contest.
 *
 * Problems can be left unnamed: for self-organised practice you often pick the
 * problems only once the clock starts, and a labelled slot is enough.
 */
import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button, Field, Input, SectionLabel, Select } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/feedback';
import { contestsRepo } from '@/db/repositories';
import { makeContest, makeContestProblem } from '@/domain/factories';
import { nextProblemLabel } from './contestLogic';
import type { Contest, ContestProblem, Topic } from '@/domain/types';
import { todayKey } from '@/lib/date';

export interface ContestSetupProps {
  open: boolean;
  onClose: () => void;
  contest?: Contest | null;
  topics: Topic[];
  onSaved?: (contest: Contest) => void;
}

const PRESET_DURATIONS = [60, 90, 120, 150, 180, 300];

export function ContestSetup({ open, onClose, contest, topics, onSaved }: ContestSetupProps) {
  const toast = useToast();
  const [draft, setDraft] = useState<Contest>(() => contest ?? makeContest());

  useEffect(() => {
    if (!open) return;
    setDraft(
      contest ??
        makeContest({
          date: todayKey(),
          durationMinutes: 120,
          problems: ['A', 'B', 'C', 'D'].map((label) => makeContestProblem(label)),
        }),
    );
  }, [open, contest]);

  const set = <K extends keyof Contest>(key: K, value: Contest[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const updateProblem = (id: string, patch: Partial<ContestProblem>) =>
    setDraft((current) => ({
      ...current,
      problems: current.problems.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));

  const addProblem = () =>
    setDraft((current) => ({
      ...current,
      problems: [...current.problems, makeContestProblem(nextProblemLabel(current.problems))],
    }));

  const removeProblem = (id: string) =>
    setDraft((current) => ({ ...current, problems: current.problems.filter((p) => p.id !== id) }));

  const save = async () => {
    if (!draft.name.trim()) {
      toast('Give the contest a name', { tone: 'error' });
      return;
    }
    if (draft.problems.length === 0) {
      toast('Add at least one problem', { tone: 'error' });
      return;
    }
    const saved = await contestsRepo.put({ ...draft, name: draft.name.trim() });
    toast(contest ? 'Contest updated' : 'Contest created');
    onSaved?.(saved);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={contest ? 'Edit contest' : 'New contest'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void save()}>
            {contest ? 'Save changes' : 'Create contest'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" required className="sm:col-span-2">
            <Input
              value={draft.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="e.g. Week 1 practice contest"
              autoFocus
            />
          </Field>
          <Field label="Source">
            <Input
              value={draft.source}
              onChange={(e) => set('source', e.target.value)}
              placeholder="Codeforces Div. 3 / Self-organised"
            />
          </Field>
          <Field label="Date">
            <Input type="date" value={draft.date} onChange={(e) => set('date', e.target.value || todayKey())} />
          </Field>
          <Field label="Duration" hint="minutes">
            <div className="flex gap-2">
              <Input
                type="number"
                min={5}
                inputMode="numeric"
                value={draft.durationMinutes}
                onChange={(e) => set('durationMinutes', Math.max(5, Number(e.target.value)))}
              />
              <Select
                value=""
                onChange={(e) => e.target.value && set('durationMinutes', Number(e.target.value))}
                className="w-28"
                aria-label="Duration presets"
              >
                <option value="">Preset</option>
                {PRESET_DURATIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes >= 60 ? `${minutes / 60}h` : `${minutes}m`}
                  </option>
                ))}
              </Select>
            </div>
          </Field>
          <Field label="Max score" hint="Optional — for IOI-style scoring">
            <Input
              type="number"
              inputMode="numeric"
              value={draft.maxScore ?? ''}
              onChange={(e) => set('maxScore', e.target.value ? Number(e.target.value) : null)}
              placeholder="—"
            />
          </Field>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <SectionLabel>Problems</SectionLabel>
            <Button size="sm" variant="ghost" icon="plus" onClick={addProblem}>
              Add problem
            </Button>
          </div>

          <div className="space-y-2">
            {draft.problems.map((problem) => (
              <div key={problem.id} className="flex items-center gap-2">
                <Input
                  value={problem.label}
                  onChange={(e) => updateProblem(problem.id, { label: e.target.value.toUpperCase().slice(0, 3) })}
                  className="w-12 shrink-0 text-center font-mono"
                  aria-label="Problem label"
                />
                <Input
                  value={problem.title}
                  onChange={(e) => updateProblem(problem.id, { title: e.target.value })}
                  placeholder="Title (optional — you can pick it when the clock starts)"
                  className="min-w-0 flex-1"
                />
                <Select
                  value={problem.topicId ?? ''}
                  onChange={(e) => updateProblem(problem.id, { topicId: e.target.value || null })}
                  className="hidden w-36 shrink-0 sm:block"
                  aria-label="Topic"
                >
                  <option value="">Topic</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.name}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  onClick={() => removeProblem(problem.id)}
                  aria-label={`Remove problem ${problem.label}`}
                  className="shrink-0 rounded p-2 text-dim transition-colors hover:text-negative"
                >
                  <Icon name="x" size={15} />
                </button>
              </div>
            ))}
          </div>

          {draft.problems.length === 0 && (
            <p className="py-3 text-sm text-dim">No problems yet — add at least one.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
