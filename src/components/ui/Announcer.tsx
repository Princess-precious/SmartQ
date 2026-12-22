'use client';

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Politeness = 'polite' | 'assertive';

interface AnnounceOptions {
  politeness?: Politeness;
  /** Messages sharing a key are throttled together. */
  key?: string;
  /** Minimum gap between announcements with the same key. */
  throttleMs?: number;
}

type Announce = (message: string, options?: AnnounceOptions) => void;

const AnnouncerContext = createContext<Announce>(() => {});

/** Announce to screen readers without flooding them (design-system §7). */
export function useAnnounce(): Announce {
  return useContext(AnnouncerContext);
}

export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Record<Politeness, string>>({ polite: '', assertive: '' });
  const lastByKey = useRef(new Map<string, number>());

  const announce = useCallback<Announce>((message, { politeness = 'polite', key, throttleMs = 0 } = {}) => {
    if (key && throttleMs > 0) {
      const last = lastByKey.current.get(key) ?? 0;
      if (Date.now() - last < throttleMs) return;
      lastByKey.current.set(key, Date.now());
    }
    // Clear first so repeating the same sentence is still announced.
    setMessages((m) => ({ ...m, [politeness]: '' }));
    requestAnimationFrame(() => setMessages((m) => ({ ...m, [politeness]: message })));
  }, []);

  return (
    <AnnouncerContext.Provider value={announce}>
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {messages.polite}
      </div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true">
        {messages.assertive}
      </div>
    </AnnouncerContext.Provider>
  );
}
