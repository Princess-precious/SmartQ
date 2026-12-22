import type { WaitEstimate } from '@/domain/types';

export function initials(name: string): string {
  const parts = name.trim().split(/[\s-]+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '';
  return (first + last).toUpperCase() || '?';
}

const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
const timeWithSeconds = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const shortDateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const dayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

/** "10:42 am" — lowercase meridiem, as in the reference. */
export function formatTime(iso: string, withSeconds = false): string {
  return (withSeconds ? timeWithSeconds : timeFormat)
    .format(new Date(iso))
    .replace(/\s?([AP])M$/i, (_, m: string) => ` ${m.toLowerCase()}m`);
}

export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/** "Nov 12": for timelines, where the year is obvious. */
export function formatShortDate(iso: string): string {
  return shortDateFormat.format(new Date(iso));
}

export function formatDay(iso: string): string {
  return dayFormat.format(new Date(iso));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Whole minutes between two instants, at least 0. */
export function minutesBetween(fromIso: string, to: Date | string): number {
  const end = typeof to === 'string' ? new Date(to) : to;
  return Math.max(0, Math.round((end.getTime() - new Date(fromIso).getTime()) / 60_000));
}

export interface FigurePart {
  value: string;
  unit?: string;
  /** Small grey qualifier before the value, e.g. "under". */
  prefix?: string;
}

export interface WaitText {
  /** For the Figure component. */
  parts: FigurePart[];
  /** For screen readers and sentences. */
  spoken: string;
}

/** Wait estimates as figure parts, never as an exact promise. */
export function formatWait(wait: WaitEstimate): WaitText {
  switch (wait.kind) {
    case 'range':
      // Past 90 minutes, minutes stop meaning much: show whole hours.
      if (wait.maxMinutes >= 90) {
        const low = Math.max(1, Math.floor(wait.minMinutes / 60));
        const high = Math.max(low + 1, Math.ceil(wait.maxMinutes / 60));
        return {
          parts: [{ value: `${low}–${high}`, unit: 'h' }],
          spoken: `${low} to ${high} hours`,
        };
      }
      return {
        parts: [{ value: `${wait.minMinutes}–${wait.maxMinutes}`, unit: 'min' }],
        spoken: `${wait.minMinutes} to ${wait.maxMinutes} minutes`,
      };
    case 'under':
      return {
        parts: [{ prefix: 'under', value: String(wait.maxMinutes), unit: 'min' }],
        spoken: `under ${wait.maxMinutes} minutes`,
      };
    case 'next':
      return { parts: [{ value: 'Next' }], spoken: "you're next" };
    case 'paused':
      return {
        parts: [{ value: 'Paused' }],
        spoken: wait.reason === 'no_counters' ? 'paused, no counters are serving' : 'paused',
      };
  }
}

/** "2" → "counter 2"; a named counter is used as is. */
export function counterName(label: string | undefined): string {
  if (!label) return 'the counter';
  return /^\d+$/.test(label) ? `counter ${label}` : label;
}
