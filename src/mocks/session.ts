/**
 * Mock session. A normal sign-in is stored per browser (like a cookie);
 * the dev panel can override it per tab, so two tabs can be two people.
 */
const KEY = 'smartq.session';
const listeners = new Set<() => void>();

function read(storage: Storage | undefined): string | null {
  try {
    return storage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

function storages(): { tab?: Storage; browser?: Storage } {
  if (typeof window === 'undefined') return {};
  return { tab: window.sessionStorage, browser: window.localStorage };
}

export function sessionUserId(): string | null {
  const { tab, browser } = storages();
  return read(tab) ?? read(browser);
}

export function setSession(userId: string | null, scope: 'tab' | 'browser'): void {
  const { tab, browser } = storages();
  try {
    if (scope === 'tab') {
      if (userId) tab?.setItem(KEY, userId);
      else tab?.removeItem(KEY);
    } else {
      tab?.removeItem(KEY);
      if (userId) browser?.setItem(KEY, userId);
      else browser?.removeItem(KEY);
    }
  } catch {
    // Storage blocked: the session lasts only for this page view.
  }
  for (const listener of listeners) listener();
}

export function clearSession(): void {
  const { tab, browser } = storages();
  try {
    tab?.removeItem(KEY);
    browser?.removeItem(KEY);
  } catch {
    // ignore
  }
  for (const listener of listeners) listener();
}

export function onSessionChange(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) listener();
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}
