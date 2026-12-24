import type { StatusGlyph } from '@/components/ui/StatusLabel';
import type { AccountListStatus, AccountStatus, AdminListStatus, ApplicationStatus, CodeListStatus, CodeRowStatus, SupportCategory } from '@/domain/types';

/** Short category names for staff lists (the student form uses fuller wording). */
export const CATEGORY_LABEL: Record<SupportCategory, string> = {
  health: 'Health condition',
  disability: 'Disability',
  mobility: 'Moving or standing',
  other: 'Something else',
};

export const ADMIN_TAB_LABEL: Record<AdminListStatus, string> = {
  to_review: 'To review',
  more_info: 'More info',
  approved: 'Approved',
  rejected: 'Rejected',
  revoked: 'Revoked',
  all: 'All',
};

export const APPLICATION_STATUS: Record<
  ApplicationStatus,
  { text: string; glyph: StatusGlyph; tone: 'neutral' | 'success' | 'warning' | 'danger' | 'info' }
> = {
  draft: { text: 'Draft', glyph: 'dot', tone: 'neutral' },
  submitted: { text: 'To review', glyph: 'pending', tone: 'info' },
  more_info: { text: 'Waiting for student', glyph: 'pending', tone: 'warning' },
  approved: { text: 'Approved', glyph: 'check', tone: 'success' },
  rejected: { text: 'Rejected', glyph: 'x', tone: 'danger' },
  revoked: { text: 'Revoked', glyph: 'blocked', tone: 'neutral' },
};

/** "waiting 3 days", "waiting 5 h", "waiting 20 min". */
export function waitingFor(fromIso: string, now: Date): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(fromIso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

const STATUSES: readonly AdminListStatus[] = ['to_review', 'more_info', 'approved', 'rejected', 'revoked', 'all'];

export function parseAdminStatus(value: string | null): AdminListStatus {
  return STATUSES.includes(value as AdminListStatus) ? (value as AdminListStatus) : 'to_review';
}

/** 1-based page from the URL, at least 1. */
export function parsePage(value: string | null): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export const CODE_TAB_LABEL: Record<CodeListStatus, string> = {
  active: 'Active',
  expiring: 'Expiring soon',
  expired: 'Expired',
  revoked: 'Revoked',
  all: 'All',
};

export const CODE_STATUS: Record<CodeRowStatus, { text: string; glyph: StatusGlyph; tone: 'neutral' | 'success' | 'warning' | 'danger' }> = {
  active: { text: 'Active', glyph: 'check', tone: 'success' },
  expiring: { text: 'Expiring soon', glyph: 'alert', tone: 'warning' },
  expired: { text: 'Expired', glyph: 'pending', tone: 'neutral' },
  revoked: { text: 'Revoked', glyph: 'blocked', tone: 'neutral' },
};

const CODE_STATUSES: readonly CodeListStatus[] = ['active', 'expiring', 'expired', 'revoked', 'all'];

export function parseCodeStatus(value: string | null): CodeListStatus {
  return CODE_STATUSES.includes(value as CodeListStatus) ? (value as CodeListStatus) : 'active';
}

/** "in 5 days", "today", "3 days ago" for a code's end date. */
export function daysUntil(iso: string, now: Date): string {
  const days = Math.round((new Date(iso).getTime() - now.getTime()) / 86_400_000);
  if (days === 0) return 'today';
  if (days > 0) return `in ${days} ${days === 1 ? 'day' : 'days'}`;
  return `${-days} ${days === -1 ? 'day' : 'days'} ago`;
}

export const ACCOUNT_TAB_LABEL: Record<AccountListStatus, string> = {
  pending: 'Waiting for approval',
  approved: 'Approved',
  rejected: 'Rejected',
  suspended: 'Suspended',
  all: 'All',
};

export const ACCOUNT_STATUS: Record<AccountStatus, { text: string; glyph: StatusGlyph; tone: 'neutral' | 'success' | 'warning' | 'danger' }> = {
  pending: { text: 'Waiting', glyph: 'pending', tone: 'warning' },
  approved: { text: 'Approved', glyph: 'check', tone: 'success' },
  rejected: { text: 'Rejected', glyph: 'x', tone: 'neutral' },
  suspended: { text: 'Suspended', glyph: 'blocked', tone: 'danger' },
};

const ACCOUNT_STATUSES = Object.keys(ACCOUNT_TAB_LABEL) as AccountListStatus[];

export function parseAccountStatus(value: string | null): AccountListStatus {
  return ACCOUNT_STATUSES.includes(value as AccountListStatus) ? (value as AccountListStatus) : 'pending';
}
