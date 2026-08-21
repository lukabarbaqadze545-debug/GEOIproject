/**
 * Global search palette.
 *
 * Searches problems, topics, mistakes, documents, reports and daily plans in
 * one pass. Keyboard-first on desktop (⌘K or `/`, arrows, Enter) and a plain
 * full-screen sheet on a phone.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Badge } from '@/components/ui/primitives';
import { useAllReports, useDailyGoals, useDocs, useMistakes, useProblems, useTopics } from '@/state/queries';
import { SEARCH_KIND_LABELS, searchAll, type SearchKind, type SearchResult } from '@/lib/search';

const KIND_ICONS: Record<SearchKind, IconName> = {
  problem: 'list',
  topic: 'layers',
  mistake: 'alert',
  document: 'book',
  report: 'report',
  daily: 'calendar',
};

export interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const navigate = useNavigate();

  const problems = useProblems();
  const topics = useTopics();
  const mistakes = useMistakes();
  const docs = useDocs();
  const reports = useAllReports();
  const dailyGoals = useDailyGoals();

  const results = useMemo(
    () =>
      open && query.trim()
        ? searchAll(query, { problems, topics, mistakes, docs, reports, dailyGoals })
        : [],
    [open, query, problems, topics, mistakes, docs, reports, dailyGoals],
  );

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => setActiveIndex(0), [query]);

  useEffect(() => {
    if (!open) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [open]);

  // Keep the highlighted row in view during arrow navigation.
  useEffect(() => {
    listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]);

  if (!open || typeof document === 'undefined') return null;

  const go = (result: SearchResult) => {
    navigate(result.route);
    onClose();
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(results.length - 1, 0)));
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    }
    if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault();
      go(results[activeIndex]);
    }
  };

  const totalRecords =
    problems.length + topics.length + mistakes.length + docs.length + reports.length + dailyGoals.length;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center sm:pt-[12vh]">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="animate-in relative flex h-full w-full flex-col overflow-hidden border border-border bg-bg-elevated sm:h-auto sm:max-h-[70vh] sm:max-w-xl sm:rounded-2xl"
        style={{ boxShadow: '0 24px 64px -24px rgb(0 0 0 / 0.7)' }}
        onKeyDown={onKeyDown}
      >
        <div className="safe-top flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Icon name="search" size={17} className="shrink-0 text-dim" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search everything…"
            className="min-w-0 flex-1 bg-transparent text-[15px] placeholder:text-dim focus:outline-none"
            autoComplete="off"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="shrink-0 rounded p-1 text-dim hover:text-text"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {!query.trim() ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-dim">
                Search problems, topics, mistakes, documents, reports and daily plans.
              </p>
              <p className="mt-1.5 text-xs text-dim">
                {totalRecords} record{totalRecords === 1 ? '' : 's'} stored on this device.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-muted">No matches for "{query.trim()}".</p>
              <p className="mt-1.5 text-xs text-dim">Every word must appear somewhere in the record.</p>
            </div>
          ) : (
            <ul ref={listRef} className="p-2">
              {results.map((result, index) => (
                <li key={`${result.kind}-${result.id}`}>
                  <button
                    type="button"
                    onClick={() => go(result)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={clsx(
                      'flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors',
                      index === activeIndex ? 'bg-surface-2' : 'hover:bg-surface-2/60',
                    )}
                  >
                    <Icon name={KIND_ICONS[result.kind]} size={16} className="mt-0.5 shrink-0 text-dim" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="min-w-0 truncate text-sm font-medium text-text">{result.title}</span>
                        <Badge tone="neutral" className="shrink-0">
                          {SEARCH_KIND_LABELS[result.kind]}
                        </Badge>
                      </div>
                      {result.subtitle && <p className="mt-0.5 truncate text-xs text-dim">{result.subtitle}</p>}
                      {result.snippet && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted">{result.snippet}</p>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="safe-bottom hidden items-center gap-4 border-t border-border px-4 py-2 text-[11px] text-dim sm:flex">
          <span>
            <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono">↑↓</kbd> navigate
          </span>
          <span>
            <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono">↵</kbd> open
          </span>
          <span>
            <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono">esc</kbd> close
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
