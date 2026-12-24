import { RULES } from '@/domain/rules';
import { isActive, transitionTicket } from '@/domain/ticket';
import type { AccountListStatus, AccountPage, AccountRow, AccountStatus } from '@/domain/types';
import type { AccountInput } from '@/services/contracts';
import { ServiceError } from '@/services/errors';
import type { MockDb, StudentRecord } from './db';
import { matches, page, type Query } from './admin';

export const ACCOUNT_TABS: readonly AccountListStatus[] = ['pending', 'approved', 'rejected', 'suspended', 'all'];

export const MATRIC_PATTERN = /^CU\/\d{2}\/[A-Z]{2,4}\/\d{3,4}$/i;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function accountRow(db: MockDb, s: StudentRecord): AccountRow {
  return {
    id: s.id,
    name: s.name,
    matricNumber: s.matricNumber,
    email: s.email,
    status: s.status,
    createdAt: s.createdAt,
    ...(s.decidedAt ? { decidedAt: s.decidedAt } : {}),
    ...(s.note ? { note: s.note } : {}),
    inQueue: db.tickets.some((t) => t.studentId === s.id && isActive(t)),
  };
}

export function accountPage(db: MockDb, query: Query<AccountListStatus>): AccountPage {
  const found = db.students.filter((s) => matches(query.q, s.name, s.matricNumber, s.email));
  const counts = Object.fromEntries(
    ACCOUNT_TABS.map((t) => [t, t === 'all' ? found.length : found.filter((s) => s.status === t).length]),
  ) as Record<AccountListStatus, number>;
  const rows = found
    .filter((s) => query.status === 'all' || s.status === query.status)
    // Waiting for approval: oldest first, so no one waits longest. Otherwise by name.
    .sort((a, b) => (query.status === 'pending' ? a.createdAt.localeCompare(b.createdAt) : a.name.localeCompare(b.name)))
    .map((s) => accountRow(db, s));
  return page(query.status, query.q, rows, query.offset, query.limit, counts);
}

function find(db: MockDb, id: string): StudentRecord {
  const s = db.students.find((x) => x.id === id);
  if (!s) throw new ServiceError('not_found');
  return s;
}

/** Trimmed, normalised details; throws the first problem. Matric and email must be unique. */
export function cleanInput(db: MockDb, input: AccountInput, exceptId?: string): AccountInput {
  const clean = {
    name: input.name.trim().replace(/\s+/g, ' '),
    matricNumber: input.matricNumber.trim().toUpperCase(),
    email: input.email.trim().toLowerCase(),
  };
  if (clean.name.length < 2 || !MATRIC_PATTERN.test(clean.matricNumber) || !EMAIL_PATTERN.test(clean.email)) {
    throw new ServiceError('invalid_state', 'bad account details');
  }
  const others = db.students.filter((s) => s.id !== exceptId);
  if (others.some((s) => s.matricNumber.toUpperCase() === clean.matricNumber)) throw new ServiceError('matric_taken');
  if (others.some((s) => s.email.toLowerCase() === clean.email)) throw new ServiceError('email_taken');
  return clean;
}

/** Cancel waiting tickets; refuse while the student is called at a counter. */
function clearQueue(db: MockDb, studentId: string, now: Date): void {
  if (db.tickets.some((t) => t.studentId === studentId && t.status === 'called')) throw new ServiceError('student_at_counter');
  db.tickets = db.tickets.map((t) =>
    t.studentId === studentId && isActive(t) ? { ...t, ...transitionTicket(t, { type: 'cancel', reason: 'staff' }, now) } : t,
  );
}

const FROM: Record<'approve' | 'reject' | 'suspend' | 'reinstate', readonly AccountStatus[]> = {
  approve: ['pending'],
  reject: ['pending'],
  suspend: ['approved'],
  reinstate: ['rejected', 'suspended'],
};

export function decideAccount(
  db: MockDb,
  id: string,
  action: keyof typeof FROM,
  adminId: string,
  now: Date,
  note?: string,
): void {
  const s = find(db, id);
  if (!FROM[action].includes(s.status)) throw new ServiceError('invalid_state');
  if ((action === 'reject' || action === 'suspend') && (note ?? '').trim().length < RULES.minAdminMessage) {
    throw new ServiceError('invalid_state', 'note too short');
  }
  if (action === 'suspend') clearQueue(db, id, now);
  s.status = action === 'reject' ? 'rejected' : action === 'suspend' ? 'suspended' : 'approved';
  s.decidedAt = now.toISOString();
  s.decidedBy = adminId;
  if (s.status === 'approved') delete s.note;
  else s.note = (note ?? '').trim();
}

/** Remove the account and everything tied to it. Returns the evidence file ids to delete from file storage. */
export function removeAccount(db: MockDb, id: string, now: Date): string[] {
  find(db, id);
  clearQueue(db, id, now);
  const files = db.applications.filter((a) => a.studentId === id).flatMap((a) => a.evidence.map((f) => f.id));
  db.students = db.students.filter((s) => s.id !== id);
  db.tickets = db.tickets.filter((t) => t.studentId !== id);
  db.applications = db.applications.filter((a) => a.studentId !== id);
  db.codes = db.codes.filter((c) => c.studentId !== id);
  db.brokenEvidence = db.brokenEvidence.filter((f) => !files.includes(f));
  return files;
}
