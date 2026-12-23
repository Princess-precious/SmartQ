'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlClasses } from '@/components/ui/Field';
import { Icon } from '@/components/ui/Icon';
import { parsePage } from '@/lib/admin';
import { cn } from '@/lib/cn';

export const PAGE_SIZE = 50;

/**
 * Tab, search and page live in the URL (`?status=&q=&page=`), so a list can be shared and reloaded.
 * The default tab is left out of the URL.
 */
export function useListParams<S extends string>(parse: (value: string | null) => S, fallback: S) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const status = parse(params.get('status'));
  const q = params.get('q') ?? '';
  const page = parsePage(params.get('page'));
  const set = (next: { status?: S; q?: string; page?: number }) => {
    const merged = { status, q, page, ...next };
    const search = new URLSearchParams();
    if (merged.status !== fallback) search.set('status', merged.status);
    if (merged.q) search.set('q', merged.q);
    if (merged.page > 1) search.set('page', String(merged.page));
    const qs = search.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  // A stable callback for the debounced search box.
  const setRef = useRef(set);
  useEffect(() => {
    setRef.current = set;
  });
  const [onSearch] = useState(() => (text: string) => setRef.current({ q: text, page: 1 }));
  return { status, q, page, set, onSearch };
}

/** Debounced (250 ms) search that follows the URL when it changes elsewhere (Back, Clear search). */
export function SearchBox({
  id,
  label,
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (q: string) => void;
}) {
  const [text, setText] = useState(value);
  const typed = useRef(value);
  useEffect(() => {
    if (value !== typed.current) {
      typed.current = value;
      setText(value);
    }
  }, [value]);
  useEffect(() => {
    if (text === typed.current) return;
    const timer = window.setTimeout(() => {
      typed.current = text.trim();
      onChange(text.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [text, onChange]);
  return (
    <div className="relative w-full sm:w-80">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-subtle" />
      <input
        id={id}
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className={cn(controlClasses, 'h-11 pl-10')}
      />
    </div>
  );
}

/** "Showing 1–50 of 312" with Previous and Next (only when there's more than one page). */
export function Pager({
  offset,
  shown,
  total,
  onPage,
}: {
  offset: number;
  shown: number;
  total: number;
  /** 1-based page to go to. */
  onPage: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 md:px-6">
      <p className="tabular text-caption text-fg-muted" aria-live="polite">
        Showing {offset + 1}–{offset + shown} of {total}
      </p>
      {total > PAGE_SIZE ? (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => onPage(Math.max(1, offset / PAGE_SIZE))}>
            Previous
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={offset + shown >= total}
            onClick={() => onPage(offset / PAGE_SIZE + 2)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Clear search: the button disappears with the empty state, so focus goes to the search box. */
export function clearSearch(searchId: string, set: (next: { q: string; page: number }) => void) {
  set({ q: '', page: 1 });
  document.getElementById(searchId)?.focus();
}
