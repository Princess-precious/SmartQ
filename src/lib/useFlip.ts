'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * FLIP for a live list (the container must be positioned, so offsetTop is relative to it): children with `data-flip-id` glide from where they
 * were to where they are now; new ones fade up 8 px. Skipped under reduced motion.
 * `version` changes whenever the list's order or contents change.
 */
export function useFlip(container: RefObject<HTMLElement | null>, version: string) {
  const previous = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const rows = [...root.querySelectorAll<HTMLElement>('[data-flip-id]')];
    const next = new Map(rows.map((row) => [row.dataset.flipId as string, row.offsetTop]));
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const before = previous.current;
    if (!reduce && before.size > 0 && typeof rows[0]?.animate === 'function') {
      for (const row of rows) {
        const id = row.dataset.flipId as string;
        const from = before.get(id);
        const to = next.get(id) ?? 0;
        const timing = { duration: 200, easing: 'cubic-bezier(0.2, 0, 0, 1)' };
        if (from === undefined) {
          row.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], timing);
        } else if (Math.abs(from - to) > 1) {
          row.animate([{ transform: `translateY(${from - to}px)` }, { transform: 'none' }], timing);
        }
      }
    }
    previous.current = next;
  }, [container, version]);
}
