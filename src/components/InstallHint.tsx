/**
 * Install prompt.
 *
 * Android/Chromium fire `beforeinstallprompt`, which we defer and re-fire from
 * a button. iOS Safari has no such event, so it gets the Share-sheet
 * instructions instead — which is the only way to install there.
 *
 * The hint is dismissed permanently once acted on, and never appears when the
 * app is already running standalone.
 */
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Button, Card } from '@/components/ui/primitives';

const DISMISS_KEY = 'geoi-install-dismissed';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari exposes standalone on navigator, not via display-mode.
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    // iPadOS 13+ reports as a Mac; touch points disambiguate it.
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function InstallHint() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [showIosSteps, setShowIosSteps] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === '1') return;
    } catch {
      // Storage blocked — showing the hint once per session is fine.
    }
    setDismissed(false);
    setShowIosSteps(isIos());

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDismissed(true);

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* nothing to persist to */
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    dismiss();
  };

  if (dismissed || (!deferred && !showIosSteps)) return null;

  return (
    <Card className="mt-6 border-accent/25 bg-accent-soft/25 p-4">
      <div className="flex items-start gap-3">
        <Icon name="download" size={18} className="mt-0.5 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-text">დააინსტალირე ეს აპლიკაცია შენს მოწყობილობაზე</p>
          {deferred ? (
            <p className="mt-1 text-[13px] text-muted">
              ის მთელ ეკრანზე იხსნება მთავარი ეკრანიდან და ინტერნეტის გარეშეც მუშაობს.
            </p>
          ) : (
            <p className="mt-1 text-[13px] text-muted">
              Safari-ში შეეხე <span className="font-medium text-text">Share</span>-ს, შემდეგ{' '}
              <span className="font-medium text-text">Add to Home Screen</span>-ს. შემდეგ ის იხსნება
              full-screen and works offline.
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {deferred && (
              <Button size="sm" variant="primary" onClick={() => void install()}>
                ინსტალაცია
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={dismiss}>
              {deferred ? 'ახლა არა' : 'გასაგებია'}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
