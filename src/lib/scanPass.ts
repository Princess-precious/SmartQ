/**
 * The pass from a scanned check-in code, kept in this tab while the student signs in.
 * sessionStorage: it belongs to this visit and is gone when the tab closes.
 */
const KEY = 'smartq.checkin.pass';

export interface ScanPass {
  pass: string;
  expiresAt: string;
}

export function saveScanPass(value: ScanPass): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    // Storage blocked: the student will need to scan again after signing in.
  }
}

/** The pass if it hasn't expired; an expired one is removed. */
export function readScanPass(now: number = Date.now()): ScanPass | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as ScanPass;
    if (new Date(value.expiresAt).getTime() <= now) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

export function clearScanPass(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/** A check-in code from a scanned QR (our URL with `?code=`) or typed text. Null if it isn't one. */
export function codeFromScan(text: string): string | null {
  const trimmed = text.trim();
  try {
    const url = new URL(trimmed);
    if (url.pathname.replace(/\/$/, '') !== '/check-in') return null;
    const code = url.searchParams.get('code');
    return code ? code.toUpperCase().replace(/[^0-9A-Z]/g, '') : null;
  } catch {
    const code = trimmed.toUpperCase().replace(/[^0-9A-Z]/g, '');
    return code.length === 6 ? code : null;
  }
}
