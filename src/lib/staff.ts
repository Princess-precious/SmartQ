import { RULES } from '@/domain/rules';
import type { StaffTicketView } from '@/domain/types';

/** "1:05" or "12:40" for elapsed time; hours as "1:02:10". */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** "1 minute 5 seconds", for screen readers. */
export function speakElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const parts = [];
  if (m) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
  if (s || !m) parts.push(`${s} ${s === 1 ? 'second' : 'seconds'}`);
  return parts.join(' ');
}

/**
 * Whether Missed is allowed yet (mirrors the server rule), and if not,
 * how long until the time rule allows it.
 */
export function missedState(ticket: StaffTicketView, now: Date): { allowed: true } | { allowed: false; waitMs: number } {
  if (ticket.status !== 'called') return { allowed: false, waitMs: Number.POSITIVE_INFINITY };
  if (ticket.callCount >= 2) return { allowed: true };
  const since = ticket.firstCalledAt ? now.getTime() - new Date(ticket.firstCalledAt).getTime() : 0;
  const waitMs = RULES.missedAfterSeconds * 1000 - since;
  return waitMs <= 0 ? { allowed: true } : { allowed: false, waitMs };
}

/** Whether a keyboard event is a bare letter press outside any field or dialog. */
export function isShortcut(event: KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return false;
  // The target can be the document or window (no `closest`), e.g. for script-dispatched events.
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest('input, textarea, select, [contenteditable="true"], dialog[open]')) return false;
  return !document.querySelector('dialog[open]');
}
