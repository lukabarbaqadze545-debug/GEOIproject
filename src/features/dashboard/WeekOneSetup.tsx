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
      toast('1-ლი კვირის გეგმა დაინსტალირდა', {
        tone: 'success',
        detail: `დაიგეგმა ${result.daysCreated} დღე${
          result.contestCreated ? ' და დაინიშნა სავარჯიშო ტურნირი' : ''
        }. არაფერია შესრულებულად მონიშნული — ეს შენი მიზნებია.`,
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
            <h2 className="text-base font-semibold text-text">დაიწყე 1-ლი კვირის სავარჯიშო გეგმით</h2>
            <p className="mt-1 text-sm text-muted">
              შვიდი დღე C++-ის საფუძვლებიდან დალაგებამდე და სრულ გადარჩევამდე, მეექვსე დღეს დროზე
              გათვლილი სავარჯიშო ტურნირით და მეშვიდე დღეს კვირის ანგარიშით.
            </p>

            <ul className="mt-3 grid gap-1.5 text-[13px] text-muted sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                სინტაქსი, I/O, პირობები, ციკლები, ფუნქციები
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                მასივები, vector, string, pair, STL-ის საფუძვლები
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                სირთულე, დალაგება, სიმულაცია, სრული გადარჩევა
              </li>
              <li className="flex items-center gap-2">
                <Icon name="check" size={13} className="text-accent" />
                {totalProblems} ამოცანა · {Math.round(totalMinutes / 60)} სთ ფოკუსირებული სწავლა
              </li>
            </ul>

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon="calendar"
                disabled={installing}
                onClick={() => void install(true)}
              >
                ამ კვირისთვის დაინსტალირება
              </Button>
              <Button variant="secondary" disabled={installing} onClick={() => void install(false)}>
                სამაგიეროდ დღეს დაწყება
              </Button>
              <Button variant="ghost" onClick={() => setDismissed(true)}>
                ახლა არა
              </Button>
            </div>
            <p className="mt-2.5 text-xs text-dim">
              „ამ კვირისთვის“ გეგმას ორშაბათიდან ({startOfWeek(todayKey())}) ალაგებს, რომ კვირის
              ანგარიშს დაემთხვეს. უკვე არსებული დღეები არასოდეს გადაიწერება.
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
