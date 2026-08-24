import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { backupFileName, clearAllData, exportBackup, importBackup, validateBackup } from './backup';
import { db } from './db';
import { problemsRepo, settingsRepo, topicsRepo } from './repositories';
import { makeProblem, makeTopic } from '@/domain/factories';
import { bootstrapIfNeeded, seedWeekOne } from './seed';
import { SEED_TOPICS } from '@/domain/curriculum';

beforeEach(async () => {
  await clearAllData();
});

describe('exportBackup', () => {
  it('captures every table with a versioned envelope', async () => {
    await topicsRepo.put(makeTopic({ name: 'Loops' }));
    await problemsRepo.put(makeProblem({ title: 'Watermelon' }));

    const backup = await exportBackup();
    expect(backup.format).toBe('geoi-training-os-backup');
    expect(backup.version).toBe(1);
    expect(backup.data.topics).toHaveLength(1);
    expect(backup.data.problems[0]!.title).toBe('Watermelon');
    expect(backup.counts.problems).toBe(1);
    expect(Object.keys(backup.data)).toEqual(
      expect.arrayContaining(['problems', 'topics', 'dailyGoals', 'sessions', 'timers', 'contests', 'upsolve', 'mistakes', 'reports', 'docs', 'folders', 'settings']),
    );
  });

  it('survives a full round trip', async () => {
    await topicsRepo.put(makeTopic({ name: 'Vector' }));
    await problemsRepo.put(makeProblem({ title: 'Sorted Array', result: 'solved_independently', timeSpentSeconds: 900 }));
    const backup = await exportBackup();

    await clearAllData();
    expect(await db.problems.count()).toBe(0);

    await importBackup(backup, 'replace');
    const restored = await problemsRepo.all();
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({ title: 'Sorted Array', result: 'solved_independently', timeSpentSeconds: 900 });
  });
});

describe('validateBackup', () => {
  it('accepts a genuine export', async () => {
    const result = validateBackup(await exportBackup());
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a file that is not a backup', () => {
    expect(validateBackup({ hello: 'world' }).ok).toBe(false);
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup('a string').ok).toBe(false);
  });

  it('rejects records without ids', () => {
    const result = validateBackup({
      format: 'geoi-training-os-backup',
      version: 1,
      data: { problems: [{ title: 'no id' }] },
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('id არ აქვს');
  });

  it('warns but still accepts a newer format version', () => {
    const result = validateBackup({
      format: 'geoi-training-os-backup',
      version: 99,
      data: { problems: [] },
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.join(' ')).toContain('უფრო ახალმა ვერსიამ');
  });

  it('ignores unknown sections with a warning', () => {
    const result = validateBackup({
      format: 'geoi-training-os-backup',
      version: 1,
      data: { problems: [], futureThing: [] },
    });
    expect(result.ok).toBe(true);
    expect(result.warnings.join(' ')).toContain('futureThing');
  });
});

describe('importBackup', () => {
  it('replace mode discards local data', async () => {
    await problemsRepo.put(makeProblem({ id: 'keep-me', title: 'Local only' }));
    const backup = { ...(await exportBackup()), data: { ...(await exportBackup()).data, problems: [makeProblem({ id: 'from-file', title: 'From backup' })] } };

    await importBackup(backup, 'replace');
    const all = await problemsRepo.all();
    expect(all).toHaveLength(1);
    expect(all[0]!.id).toBe('from-file');
  });

  it('merge mode keeps both sides', async () => {
    await problemsRepo.put(makeProblem({ id: 'local', title: 'Local only' }));
    const base = await exportBackup();
    const backup = { ...base, data: { ...base.data, problems: [makeProblem({ id: 'remote', title: 'From backup' })] } };

    await importBackup(backup, 'merge');
    const all = await problemsRepo.all();
    expect(all.map((p) => p.id).sort()).toEqual(['local', 'remote']);
  });

  it('merge resolves conflicts by keeping the newer record', async () => {
    const older = makeProblem({ id: 'same', title: 'Old title', updatedAt: 1000 });
    const newer = { ...older, title: 'New title', updatedAt: 2000 };

    await db.problems.put(newer);
    const base = await exportBackup();
    await importBackup({ ...base, data: { ...base.data, problems: [older] } }, 'merge');
    expect((await problemsRepo.get('same'))!.title).toBe('New title');

    await db.problems.put(older);
    await importBackup({ ...base, data: { ...base.data, problems: [newer] } }, 'merge');
    expect((await problemsRepo.get('same'))!.title).toBe('New title');
  });

  it('always leaves a usable settings row behind', async () => {
    const base = await exportBackup();
    await importBackup({ ...base, data: { ...base.data, settings: [] } }, 'replace');
    const settings = await settingsRepo.get();
    expect(settings.id).toBe('settings');
  });
});

describe('backupFileName', () => {
  it('is filesystem-safe and timestamped', () => {
    const name = backupFileName(new Date('2026-08-21T15:04:05Z'));
    expect(name).toBe('geoi-training-backup-2026-08-21-15-04-05.json');
    expect(name).not.toMatch(/[:/\\]/);
  });
});

describe('seeding', () => {
  it('installs the curriculum exactly once', async () => {
    await bootstrapIfNeeded();
    const first = await topicsRepo.all();
    expect(first).toHaveLength(SEED_TOPICS.length);

    // Edit a topic, then bootstrap again — it must not be reset.
    await topicsRepo.update(first[0]!.id, { status: 'strong', name: 'Renamed' });
    await bootstrapIfNeeded();

    const second = await topicsRepo.all();
    expect(second).toHaveLength(SEED_TOPICS.length);
    expect(second.find((t) => t.id === first[0]!.id)).toMatchObject({ status: 'strong', name: 'Renamed' });
  });

  it('reports a fresh install only when the database is empty', async () => {
    expect((await bootstrapIfNeeded()).freshInstall).toBe(true);
    await problemsRepo.put(makeProblem({ title: 'x' }));
    expect((await bootstrapIfNeeded()).freshInstall).toBe(false);
  });

  it('creates the seven-day Week 1 plan without marking anything done', async () => {
    const result = await seedWeekOne('2026-08-19');
    expect(result.daysCreated).toBe(7);
    expect(result.startDate).toBe('2026-08-17');
    expect(result.contestCreated).toBe(true);

    const goals = await db.dailyGoals.toArray();
    expect(goals).toHaveLength(7);
    expect(goals.every((g) => g.tasks.length > 0)).toBe(true);
    expect(goals.flatMap((g) => g.tasks).every((t) => !t.done)).toBe(true);
    expect(goals.every((g) => g.closedAt === null)).toBe(true);

    // Targets land inside the 15–25 problem goal for the week.
    const target = goals.reduce((sum, g) => sum + g.targetProblems, 0);
    expect(target).toBeGreaterThanOrEqual(15);
    expect(target).toBeLessThanOrEqual(25);

    const contests = await db.contests.toArray();
    expect(contests).toHaveLength(1);
    expect(contests[0]!.status).toBe('planned');
    expect(contests[0]!.problems).toHaveLength(4);
  });

  it('links seeded days to seeded topics', async () => {
    await seedWeekOne('2026-08-17');
    const goals = await db.dailyGoals.toArray();
    const topics = await db.topics.toArray();
    const ids = new Set(topics.map((t) => t.id));
    const linked = goals.flatMap((g) => g.topicIds);
    expect(linked.length).toBeGreaterThan(0);
    expect(linked.every((id) => ids.has(id))).toBe(true);
  });

  it('never overwrites a day that already has a plan', async () => {
    await seedWeekOne('2026-08-17');
    await db.dailyGoals.where('date').equals('2026-08-17').modify({ title: 'My own plan' });

    const second = await seedWeekOne('2026-08-17');
    expect(second.daysCreated).toBe(0);
    expect(second.daysSkipped).toBe(7);
    const goal = await db.dailyGoals.where('date').equals('2026-08-17').first();
    expect(goal!.title).toBe('My own plan');
  });
});
