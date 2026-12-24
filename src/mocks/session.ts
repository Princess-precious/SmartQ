/**
 * Mock session, standing in for the server's session cookie.
 *
 * A normal sign-in is stored per browser with the time it was last used. It ends after a stretch
 * without opening the app: `rememberDays` (from Settings) with "Remember me", or
 * `RULES.sessionIdleHours` without it. Each visit pushes the end back (a sliding expiry).
 * The dev panel can override it per tab, so two tabs can be two people; tab sessions don't expire.
 */
import { RULES } from '@/domain/rules';

const KEY = 'smartq.session';
const NOTICE_KEY = 'smartq.session.notice';
const DAY = 86_400_000;
/** Don't rewrite storage on every read; a minute's precision is plenty for days-long expiry. */
const TOUCH_EVERY_MS = 60_000;

export type SignOutNotice = 'expired' | 'revoked';

interface StoredSession {
  userId: string;
  remember: boolean;
  /** Idle limit in days when remembered (copied from Settings, refreshed on each visit). */
  days: number;
  lastSeenAt: number;
}

const listeners = new Set<() => void>();

function storages(): { tab?: Storage; browser?: Storage } {
  if (typeof window === 'undefined') return {};
  return { tab: window.sessionStorage, browser: window.localStorage };
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function idleLimitMs(session: Pick<StoredSession, 'remember' | 'days'>): number {
  return session.remember ? session.days * DAY : RULES.sessionIdleHours * 3_600_000;
}

function readBrowser(browser: Storage | undefined): StoredSession | null {
  const raw = safe(() => browser?.getItem(KEY) ?? null, null);
  if (!raw) return null;
  const parsed = safe<unknown>(() => JSON.parse(raw), null);
  if (parsed && typeof parsed === 'object' && 'userId' in parsed) return parsed as StoredSession;
  // An older plain id: treat it as remembered from now.
  return { userId: raw, remember: true, days: 30, lastSeenAt: Date.now() };
}

function writeBrowser(browser: Storage | undefined, session: StoredSession | null): void {
  safe(() => (session ? browser?.setItem(KEY, JSON.stringify(session)) : browser?.removeItem(KEY)), undefined);
}

function setNotice(notice: SignOutNotice): void {
  safe(() => storages().browser?.setItem(NOTICE_KEY, notice), undefined);
}

/** The signed-in user id, or null. An expired browser session is removed here. */
export function sessionUserId(now: number = Date.now()): string | null {
  const { tab, browser } = storages();
  const override = safe(() => tab?.getItem(KEY) ?? null, null);
  if (override) return override;
  const session = readBrowser(browser);
  if (!session) return null;
  if (now - session.lastSeenAt > idleLimitMs(session)) {
    writeBrowser(browser, null);
    setNotice('expired');
    queueMicrotask(notify);
    return null;
  }
  return session.userId;
}

export function setSession(
  userId: string | null,
  scope: 'tab' | 'browser',
  options: { remember: boolean; days: number } = { remember: true, days: 30 },
): void {
  const { tab, browser } = storages();
  if (scope === 'tab') {
    safe(() => (userId ? tab?.setItem(KEY, userId) : tab?.removeItem(KEY)), undefined);
  } else {
    safe(() => tab?.removeItem(KEY), undefined);
    safe(() => browser?.removeItem(NOTICE_KEY), undefined);
    writeBrowser(browser, userId ? { userId, ...options, lastSeenAt: Date.now() } : null);
  }
  notify();
}

/**
 * The app was opened or used: push the end of a browser session back. `days` is the current
 * "Remember me" length from Settings, so an admin's change applies from the next visit.
 */
export function touchSession(days: number, now: number = Date.now()): void {
  const { browser } = storages();
  const session = readBrowser(browser);
  if (!session || now - session.lastSeenAt > idleLimitMs(session)) return;
  if (now - session.lastSeenAt < TOUCH_EVERY_MS && session.days === days) return;
  writeBrowser(browser, { ...session, days, lastSeenAt: now });
}

/** When the browser session ends if the app isn't opened again (ms since epoch), or null. */
export function sessionExpiresAt(): number | null {
  const session = readBrowser(storages().browser);
  return session ? session.lastSeenAt + idleLimitMs(session) : null;
}

export function clearSession(notice?: SignOutNotice): void {
  const { tab, browser } = storages();
  safe(() => tab?.removeItem(KEY), undefined);
  writeBrowser(browser, null);
  if (notice) setNotice(notice);
  notify();
}

/** Why the last session ended on its own. Cleared by the next sign-in. */
export function signOutNotice(): SignOutNotice | null {
  const value = safe(() => storages().browser?.getItem(NOTICE_KEY) ?? null, null);
  return value === 'expired' || value === 'revoked' ? value : null;
}

/** Dev only: make the browser session look unused for longer than its limit. */
export function ageSessionPastLimit(): void {
  const { browser } = storages();
  const session = readBrowser(browser);
  if (!session) return;
  writeBrowser(browser, { ...session, lastSeenAt: Date.now() - idleLimitMs(session) - 60_000 });
  notify();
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
