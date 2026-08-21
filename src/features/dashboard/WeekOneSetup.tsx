/**
 * Week 1 setup card.
 *
 * Shown on a fresh install. Installs the seven-day starter plan as *goals* —
 * nothing is pre-completed, because a training log that starts with fake
 * progress is worthless.
 */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { useToast } from '@/components/ui/feedback';
import { seedWeekOne } from '@/db/seed';
import { WEEK_ONE_PLAN } from '@/domain/curriculum';
import { startOfWeek, todayKey } from '@/lib/date';

export function WeekOneSetup({ className }: { className?: string }) {
  const toast = useToast();
  const navigate = useNavigate();
  const [installing, setInstalling] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const totalProblems = WEEK_ONE_PLAN.reduce((sum, day) => sum + day.targetProblems, 0);
  const totalMinutes = WEEK_ONE_PLAN.reduce((sum, day) => sum + day.targetStudyMinutes, 0);

  if (dismissed) return null;

  const install = async (alignToWeek: boolean) => {
    setInstalling(true);
    try {
      const result = await seedWeekOne(todayKey(), alignToWeek);
      toast('Week 1 plan installed', {
        tone: 'success',
        detail: `${result.daysCreated} day${result.daysCreated === 1 ? '' : 's'} planned${
          result.contestCreated ? ' and a practice contest scheduled' : ''
        }. Nothing is marked as done — these are your goals.`,
        durationMs: 8000,
      });
      navigate('/daily');
    } finally {
      setInstalling(false);
    }
  };

  return (
    <Card className={`border-accent/25 bg-accent-soft/20 ${className ?? ''}`}>
      <div className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Icon name="sparkles" size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-text">Start with the Week 1 training plan</h2>
            <p className="mt-1 text-sm text-muted">
              Seven days covering C++ basics through sorting and brute force, with a timed practice
              contest on day six and a weekly report on day seven.
            </p>

            <ul className="mt-3 grid gap-1.5 text-[13px] text-muted sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                Syntax, I/O, conditions, loops, functions
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                Arrays, vector, string, pair, STL basics
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                Complexity, sorting, simulation, brute force
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                {totalProblems} problems · {Math.round(totalMinutes / 60)}h of focused study
              </li>
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon="calendar"
                disabled={installing}
                onClick={() => void install(true)}
              >
                Install for this week
              </Button>
              <Button variant="secondary" disabled={installing} onClick={() => void install(false)}>
                Start today instead
              </Button>
              <Button variant="ghost" onClick={() => setDismissed(true)}>
                Not now
              </Button>
            </div>
            <p className="mt-2.5 text-xs text-dim">
              "This week" lays the plan out from Monday ({startOfWeek(todayKey())}) so it lines up with
              your weekly report. Existing days are never overwritten.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
