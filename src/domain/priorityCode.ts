import { RULES } from './rules';
import type { PriorityCode } from './types';

/** No 0/O, 1/I/L: codes are read aloud and typed on phones. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const GROUP = 4;

export function generatePriorityCode(random: () => number = Math.random): string {
  const pick = () => ALPHABET[Math.floor(random() * ALPHABET.length)] ?? 'X';
  const group = () => Array.from({ length: GROUP }, pick).join('');
  return `${group()}-${group()}`;
}

/** Uppercase, strip spaces and dashes, re-insert the dash. */
export function normalizePriorityCode(input: string): string {
  const raw = input.toUpperCase().replace(/[\s-]/g, '');
  if (raw.length <= GROUP) return raw;
  return `${raw.slice(0, GROUP)}-${raw.slice(GROUP, GROUP * 2)}`;
}

export function isWellFormedPriorityCode(code: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${GROUP}}-[${ALPHABET}]{${GROUP}}$`).test(code);
}

export type CodeCheck =
  | { ok: true }
  | { ok: false; reason: 'malformed' | 'not_found' | 'not_yours' | 'revoked' | 'expired' };

/** A priority code belongs to one student account and works for nobody else. */
export function checkPriorityCode(
  input: string,
  record: PriorityCode | undefined,
  studentId: string,
  now: Date,
): CodeCheck {
  if (!isWellFormedPriorityCode(normalizePriorityCode(input))) return { ok: false, reason: 'malformed' };
  if (!record) return { ok: false, reason: 'not_found' };
  if (record.studentId !== studentId) return { ok: false, reason: 'not_yours' };
  if (record.status === 'revoked') return { ok: false, reason: 'revoked' };
  if (record.status === 'expired' || (record.validUntil && new Date(record.validUntil) < now)) {
    return { ok: false, reason: 'expired' };
  }
  return { ok: true };
}

/** The default end of a new code: the next semester end (`RULES.semesterEnd`) after `now`, end of day local. */
export function endOfSemester(now: Date): string {
  const { month, day } = RULES.semesterEnd;
  let end = new Date(now.getFullYear(), month - 1, day, 23, 59, 59);
  if (end <= now) end = new Date(now.getFullYear() + 1, month - 1, day, 23, 59, 59);
  return end.toISOString();
}

/** What a code is today: revoked, expired, expiring soon (≤ `RULES.codeExpiringDays`) or active. */
export function codeStatusAt(code: PriorityCode, now: Date): 'active' | 'expiring' | 'expired' | 'revoked' {
  if (code.status === 'revoked') return 'revoked';
  if (code.status === 'expired') return 'expired';
  if (!code.validUntil) return 'active';
  const left = new Date(code.validUntil).getTime() - now.getTime();
  if (left <= 0) return 'expired';
  return left <= RULES.codeExpiringDays * 86_400_000 ? 'expiring' : 'active';
}
