/**
 * Settings context and theme application.
 *
 * The stored theme is mirrored into `localStorage` so the inline script in
 * index.html can apply it before first paint — IndexedDB is async and would
 * flash the wrong theme on every cold start.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { settingsRepo } from '@/db/repositories';
import { makeSettings } from '@/domain/factories';
import type { Settings } from '@/domain/types';

const THEME_STORAGE_KEY = 'geoi-theme';

interface SettingsContextValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => Promise<void>;
  loading: boolean;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/** Resolves `system` against the OS preference. Mirrors the index.html script. */
export function resolveTheme(theme: Settings['theme']): 'dark' | 'light' {
  if (theme === 'dark' || theme === 'light') return theme;
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const stored = useLiveQuery(() => settingsRepo.get(), []);
  const settings = stored ?? makeSettings();

  const update = useCallback(async (patch: Partial<Settings>) => {
    await settingsRepo.update(patch);
  }, []);

  // Apply theme to <html> and keep the pre-paint cache in sync.
  useEffect(() => {
    const root = document.documentElement;
    const applied = resolveTheme(settings.theme);
    root.setAttribute('data-theme', applied);
    root.style.colorScheme = applied;

    try {
      localStorage.setItem(THEME_STORAGE_KEY, settings.theme);
    } catch {
      // Private mode: the theme still applies for this session.
    }

    // Keep the browser UI colour in step with the app background.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])');
    const color = applied === 'light' ? '#f4f7fa' : '#0b0f14';
    if (meta) meta.content = color;

    if (settings.theme !== 'system' || !window.matchMedia) return;
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const listener = () => {
      const next = query.matches ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      root.style.colorScheme = next;
    };
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }, [settings.theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-motion', settings.reduceMotion ? 'reduced' : 'full');
  }, [settings.reduceMotion]);

  const value = useMemo<SettingsContextValue>(
    () => ({ settings, update, loading: stored === undefined }),
    [settings, update, stored],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used inside <SettingsProvider>');
  return context;
}
