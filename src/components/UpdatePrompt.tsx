/**
 * Service-worker update handling.
 *
 * The worker is registered with `registerType: 'prompt'`, so a new deploy is
 * downloaded in the background but never activated mid-session — reloading the
 * page under the user while they are typing a report would lose work. Instead
 * they get an explicit, dismissible prompt.
 */
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Icon } from '@/components/ui/Icon';
import { Button } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/feedback';

/** Check for a new deploy every hour while the app stays open. */
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

export function UpdatePrompt() {
  const toast = useToast();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      window.setInterval(() => {
        // Only poll when online; a failed update check is noise otherwise.
        if (navigator.onLine) void registration.update();
      }, UPDATE_CHECK_INTERVAL_MS);
    },
    onRegisterError(error) {
      console.error('Service worker-ის რეგისტრაცია ვერ მოხერხდა', error);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    toast('ოფლაინ რეჟიმისთვის მზადაა', {
      tone: 'success',
      detail: 'აპლიკაცია და შენი სასწავლო მონაცემები ინტერნეტის გარეშეც ხელმისაწვდომია.',
    });
    setOfflineReady(false);
  }, [offlineReady, setOfflineReady, toast]);

  if (!needRefresh) return null;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-info/25 bg-info-soft/60 px-3 py-2 sm:px-5">
      <Icon name="refresh" size={16} className="shrink-0 text-info" />
      <p className="min-w-0 flex-1 text-[13px] text-text">
        ახალი ვერსია მზადაა.{' '}
        <span className="text-muted">განახლება შენს მონაცემებს არ შეეხება.</span>
      </p>
      <Button size="sm" variant="primary" onClick={() => void updateServiceWorker(true)}>
        გადატვირთვა
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
        მოგვიანებით
      </Button>
    </div>
  );
}
