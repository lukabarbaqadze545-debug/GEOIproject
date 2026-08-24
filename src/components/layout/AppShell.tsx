/**
 * Application shell: sidebar on desktop, tab bar on phones.
 *
 * The shell owns the two things that must never scroll away — navigation and
 * the running-timer indicator — and gives the routed page a single scroll
 * container so mobile momentum scrolling behaves.
 */
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { Icon } from '@/components/ui/Icon';
import { Button } from '@/components/ui/primitives';
import { MOBILE_PRIMARY, MOBILE_SECONDARY, NAV_GROUP_LABELS, NAV_ITEMS, type NavItem } from './nav';
import { GlobalSearch } from '@/features/search/GlobalSearch';
import { ActiveTimerBar } from './ActiveTimerBar';
import { TimerRecoveryBar } from './TimerRecoveryBar';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { InstallHint } from '@/components/InstallHint';
import { useSettings } from '@/state/SettingsProvider';

function navClass(active: boolean): string {
  return clsx(
    'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
    active ? 'bg-surface-2 text-text' : 'text-muted hover:bg-surface-2/60 hover:text-text',
  );
}

function SidebarLink({ item }: { item: NavItem }) {
  return (
    <NavLink to={item.to} end={item.end} className={({ isActive }) => navClass(isActive)}>
      {({ isActive }) => (
        <>
          <Icon
            name={item.icon}
            size={17}
            className={clsx('shrink-0 transition-colors', isActive ? 'text-accent' : 'text-dim group-hover:text-muted')}
          />
          <span className="truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  );
}

function Sidebar({ onSearch }: { onSearch: () => void }) {
  const groups: NavItem['group'][] = ['train', 'review', 'write', 'system'];
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-bg-elevated lg:flex">
      <div className="flex h-14 items-center gap-2.5 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Icon name="chevronRight" size={17} strokeWidth={2.5} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text">GEOI Training OS</p>
        </div>
      </div>

      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={onSearch}
          className="flex w-full items-center gap-2 rounded-lg border border-border bg-surface-2 px-2.5 py-2 text-sm text-dim transition-colors hover:border-border-strong hover:text-muted"
        >
          <Icon name="search" size={15} />
          <span className="flex-1 text-left">Search…</span>
          <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-dim">
            ⌘K
          </kbd>
        </button>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {groups.map((group) => {
          const items = NAV_ITEMS.filter((item) => item.group === group);
          if (!items.length) return null;
          return (
            <div key={group}>
              {NAV_GROUP_LABELS[group] && (
                <p className="px-2.5 pb-1.5 text-[10px] font-semibold tracking-wider text-dim uppercase">
                  {NAV_GROUP_LABELS[group]}
                </p>
              )}
              <div className="space-y-0.5">
                {items.map((item) => (
                  <SidebarLink key={item.to} item={item} />
                ))}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

function MobileNav({ onMore }: { onMore: () => void }) {
  const location = useLocation();
  const moreActive = MOBILE_SECONDARY.some((item) => location.pathname.startsWith(item.to) && item.to !== '/');

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg-elevated/95 backdrop-blur-lg lg:hidden">
      <div className="mx-auto flex max-w-lg items-stretch">
        {MOBILE_PRIMARY.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              clsx(
                'flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors',
                isActive ? 'text-accent' : 'text-dim',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon name={item.icon} size={20} strokeWidth={isActive ? 2.1 : 1.75} />
                <span>{item.shortLabel ?? item.label}</span>
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onMore}
          className={clsx(
            'flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors',
            moreActive ? 'text-accent' : 'text-dim',
          )}
        >
          <Icon name="menu" size={20} />
          <span>მეტი</span>
        </button>
      </div>
    </nav>
  );
}

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 lg:hidden">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className="safe-bottom animate-in absolute inset-x-0 bottom-0 rounded-t-2xl border border-border bg-bg-elevated pb-16">
        <div className="flex justify-center pt-2" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-border-strong" />
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <p className="text-sm font-semibold">ყველა განყოფილება</p>
          <Button variant="ghost" size="sm" icon="x" iconOnly aria-label="დახურვა" onClick={onClose} />
        </div>
        <div className="grid grid-cols-2 gap-2 px-4 pb-4">
          {MOBILE_SECONDARY.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-2.5 rounded-xl border border-border px-3 py-3 text-sm font-medium transition-colors',
                  isActive ? 'bg-surface-2 text-text' : 'bg-surface text-muted',
                )
              }
            >
              <Icon name={item.icon} size={17} className="text-accent" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  const { settings } = useSettings();

  // Close transient surfaces on navigation.
  useEffect(() => {
    setMoreOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  // Scroll the page container to the top on route change, but keep the
  // position when only the query string changes (filters, focus params).
  useEffect(() => {
    document.getElementById('page-scroll')?.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
      // Bare "/" opens search, unless the user is typing in a field.
      if (event.key === '/' && !event.metaKey && !event.ctrlKey) {
        const target = event.target as HTMLElement | null;
        const typing =
          target?.tagName === 'INPUT' ||
          target?.tagName === 'TEXTAREA' ||
          target?.isContentEditable;
        if (!typing) {
          event.preventDefault();
          setSearchOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-bg">
      <Sidebar onSearch={() => setSearchOpen(true)} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone header: identity + search, nothing else. */}
        <header className="safe-top flex h-14 shrink-0 items-center gap-2 border-b border-border bg-bg-elevated px-3 lg:hidden">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <Icon name="chevronRight" size={15} strokeWidth={2.5} />
          </div>
          <p className="flex-1 truncate text-sm font-semibold">
            {settings.displayName ? `${settings.displayName} · GEOI` : 'GEOI Training OS'}
          </p>
          <Button variant="ghost" size="sm" icon="search" iconOnly aria-label="ძებნა" onClick={() => setSearchOpen(true)} />
        </header>

        <TimerRecoveryBar />
        <ActiveTimerBar />
        <UpdatePrompt />

        <main id="page-scroll" className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-6xl px-3 pt-4 pb-24 sm:px-5 lg:px-8 lg:pb-10">
            <Outlet />
            <InstallHint />
          </div>
        </main>
      </div>

      <MobileNav onMore={() => setMoreOpen(true)} />
      <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
