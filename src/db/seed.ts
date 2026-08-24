/**
 * First-run seeding.
 *
 * Two separate, idempotent operations:
 *  - `seedCurriculum` installs the starter topic list. It runs once, and only
 *    when the topics table is empty, so it can never overwrite edited topics.
 *  - `seedWeekOne` installs the Week 1 training plan on demand. Days that
 *    already have a plan are skipped rather than replaced.
 * Nothing seeded is marked as completed — these are goals, not history.
 */
import { db } from './db';
import { makeContest, makeContestProblem, makeDailyGoal, makeTask, makeTopic } from '@/domain/factories';
import { SEED_TOPICS, WEEK_ONE_CONTEST, WEEK_ONE_PLAN } from '@/domain/curriculum';
import { addDays, startOfWeek, todayKey } from '@/lib/date';
import { settingsRepo } from './repositories/settings';
import type { DateKey, Topic } from '@/domain/types';

/** Bumped when the seed content changes in a way worth re-offering. */
export const SEED_VERSION = 1;

export async function seedCurriculum(): Promise<Topic[]> {
  const existing = await db.topics.count();
  if (existing > 0) return db.topics.toArray();

  const topics = SEED_TOPICS.map((seed, index) =>
    makeTopic({
      name: seed.name,
      category: seed.category,
      notes: seed.notes,
      order: index * 10,
      status: 'not_started',
    }),
  );
  await db.topics.bulkPut(topics);
  return topics;
}

export interface WeekOneResult {
  daysCreated: number;
  daysSkipped: number;
  contestCreated: boolean;
  startDate: DateKey;
}

/**
 * Installs the seven-day Week 1 plan.
 *
 * @param from  Any date inside the target week. Defaults to today; the plan is
 *              laid out from the Monday of that week so it lines up with the
 *              weekly report period.
 * @param alignToWeek  When false the plan starts on `from` itself, which is
 *              what you want if today is Thursday and you want to start now.
 */
export async function seedWeekOne(
  from: DateKey = todayKey(),
  alignToWeek = true,
): Promise<WeekOneResult> {
  const topics = await seedCurriculum();
  const byName = new Map(topics.map((t) => [t.name.toLowerCase(), t.id]));
  const topicId = (name: string): string | null => byName.get(name.toLowerCase()) ?? null;

  const start = alignToWeek ? startOfWeek(from) : from;

  let daysCreated = 0;
  let daysSkipped = 0;

  for (const day of WEEK_ONE_PLAN) {
    const date = addDays(start, day.offset);
    const existing = await db.dailyGoals.where('date').equals(date).first();
    if (existing) {
      daysSkipped += 1;
      continue;
    }

    await db.dailyGoals.put(
      makeDailyGoal(date, {
        title: day.title,
        goal: day.goal,
        topicIds: day.topics.map(topicId).filter((id): id is string => id !== null),
        targetStudyMinutes: day.targetStudyMinutes,
        targetProblems: day.targetProblems,
        notes: day.notes ?? '',
        priority: 'normal',
        estimatedMinutes: day.tasks.reduce((sum, t) => sum + t.estimatedMinutes, 0),
        tasks: day.tasks.map((t) =>
          makeTask({
            text: t.text,
            estimatedMinutes: t.estimatedMinutes,
            topicId: t.topic ? topicId(t.topic) : null,
            done: false,
          }),
        ),
      }),
    );
    daysCreated += 1;
  }

  // One planned contest for the week. Skipped if a contest already exists that day.
  const contestDate = addDays(start, WEEK_ONE_CONTEST.dayOffset);
  const existingContest = await db.contests.where('date').equals(contestDate).first();
  let contestCreated = false;
  if (!existingContest) {
    await db.contests.put(
      makeContest({
        name: WEEK_ONE_CONTEST.name,
        source: WEEK_ONE_CONTEST.source,
        date: contestDate,
        durationMinutes: WEEK_ONE_CONTEST.durationMinutes,
        status: 'planned',
        notes:
          'დაწყებამდე აირჩიე ოთხი ამოცანა. არანაირი განხილვა, არანაირი მინიშნება, ტელეფონი გვერდზე. განხილვა შეავსე დასრულებისთანავე.',
        problems: WEEK_ONE_CONTEST.problems.map((p) =>
          makeContestProblem(p.label, { title: '', notes: p.hint }),
        ),
      }),
    );
    contestCreated = true;
  }

  return { daysCreated, daysSkipped, contestCreated, startDate: start };
}

/**
 * Runs at app start. Installs the curriculum for a brand-new install and marks
 * the seed version, but never touches an existing database beyond that.
 */
export async function bootstrapIfNeeded(): Promise<{ freshInstall: boolean }> {
  const topicCount = await db.topics.count();
  const problemCount = await db.problems.count();
  const goalCount = await db.dailyGoals.count();
  const freshInstall = topicCount === 0 && problemCount === 0 && goalCount === 0;

  if (topicCount === 0) await seedCurriculum();

  const settings = await settingsRepo.ensure();
  if (settings.seededVersion < SEED_VERSION) {
    await settingsRepo.update({ seededVersion: SEED_VERSION });
  }

  return { freshInstall };
}
