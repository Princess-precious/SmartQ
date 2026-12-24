/**
 * Administrator decisions and lists as pure functions over the mock database,
 * so the rules are unit-tested apart from timing and storage.
 */
import { codeStatusAt, generatePriorityCode } from '@/domain/priorityCode';
import { RULES } from '@/domain/rules';
import type {
  AdminApplication,
  AdminListStatus,
  Application,
  ApplicationPage,
  ApplicationRow,
  CodeListStatus,
  CodePage,
  CodeRow,
  PriorityCode,
} from '@/domain/types';
import { ServiceError } from '@/services/errors';
import type { MockDb } from './db';

export const ADMIN_TABS: readonly AdminListStatus[] = ['to_review', 'more_info', 'approved', 'rejected', 'revoked', 'all'];
export const CODE_TABS: readonly CodeListStatus[] = ['active', 'expiring', 'expired', 'revoked', 'all'];

export interface Query<S> {
  status: S;
  q: string;
  offset: number;
  limit: number;
}

function student(db: MockDb, id: string) {
  const s = db.students.find((x) => x.id === id);
  return { name: s?.name ?? 'Unknown student', matricNumber: s?.matricNumber ?? '—', email: s?.email ?? '' };
}

/** Latest submission or response: what the admin is waiting on. */
function submittedAt(app: Application): string {
  const last = app.events.filter((e) => e.type === 'submitted' || e.type === 'responded').at(-1);
  return last?.at ?? app.events[0]?.at ?? new Date(0).toISOString();
}

/** When the application last changed, for sorting decided lists newest first. */
function lastEventAt(app: Application): string {
  return app.events.at(-1)?.at ?? submittedAt(app);
}

export function matches(q: string, ...fields: (string | undefined)[]): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((f) => f?.toLowerCase().includes(needle));
}

function inTab(app: Application, tab: AdminListStatus): boolean {
  if (tab === 'all') return true;
  if (tab === 'to_review') return app.status === 'submitted';
  return app.status === tab;
}

export function page<S extends string, T>(status: S, q: string, all: T[], offset: number, limit: number, counts: Record<S, number>) {
  const last = all.length === 0 ? 0 : Math.floor((all.length - 1) / limit) * limit;
  const start = Math.max(0, Math.min(offset, last));
  return { status, q, items: all.slice(start, start + limit), offset: start, total: all.length, counts };
}

export function applicationPage(db: MockDb, query: Query<AdminListStatus>): ApplicationPage {
  const visible = db.applications.filter((a) => a.status !== 'draft');
  const found = visible.filter((a) => {
    const s = student(db, a.studentId);
    return matches(query.q, s.name, s.matricNumber);
  });
  const counts = Object.fromEntries(ADMIN_TABS.map((t) => [t, found.filter((a) => inTab(a, t)).length])) as Record<
    AdminListStatus,
    number
  >;
  const rows: ApplicationRow[] = found
    .filter((a) => inTab(a, query.status))
    .map((a) => {
      const s = student(db, a.studentId);
      return {
        id: a.id,
        studentName: s.name,
        matricNumber: s.matricNumber,
        category: a.category,
        status: a.status,
        submittedAt: submittedAt(a),
        responded: a.events.at(-1)?.type === 'responded',
        evidenceCount: a.evidence.length,
        _sort: query.status === 'to_review' ? submittedAt(a) : lastEventAt(a),
      };
    })
    // Waiting for a decision: oldest first. Everything else: most recent first.
    .sort((x, y) => (query.status === 'to_review' ? x._sort.localeCompare(y._sort) : y._sort.localeCompare(x._sort)))
    .map(({ _sort: _ignored, ...row }) => row);
  return page(query.status, query.q, rows, query.offset, query.limit, counts);
}

export function adminApplication(db: MockDb, id: string): AdminApplication {
  const app = db.applications.find((a) => a.id === id && a.status !== 'draft');
  if (!app) throw new ServiceError('not_found');
  const code = db.codes.filter((c) => c.applicationId === id).at(-1);
  return { ...app, student: student(db, app.studentId), ...(code ? { code } : {}) };
}

/** A decision needs the version the admin saw, on an application still waiting for one. */
function decidable(db: MockDb, id: string, version: number): Application {
  const app = db.applications.find((a) => a.id === id && a.status !== 'draft');
  if (!app) throw new ServiceError('not_found');
  if (app.version !== version || app.status !== 'submitted') throw new ServiceError('already_decided');
  return app;
}

function requireMessage(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length < RULES.minAdminMessage) throw new ServiceError('invalid_state', 'message too short');
  return trimmed;
}

function staffName(db: MockDb, staffId: string): string {
  return db.staff.find((s) => s.id === staffId)?.name ?? 'An administrator';
}

export function approveApplication(
  db: MockDb,
  id: string,
  staffId: string,
  input: { version: number; validUntil: string | null },
  now: Date,
): PriorityCode {
  const app = decidable(db, id, input.version);
  if (input.validUntil !== null && new Date(input.validUntil) <= now) throw new ServiceError('invalid_state', 'validUntil in the past');
  let value = generatePriorityCode();
  while (db.codes.some((c) => c.code === value)) value = generatePriorityCode();
  const code: PriorityCode = {
    code: value,
    studentId: app.studentId,
    applicationId: app.id,
    issuedAt: now.toISOString(),
    validUntil: input.validUntil,
    status: 'active',
  };
  db.codes.push(code);
  app.status = 'approved';
  app.validUntil = input.validUntil;
  app.adminMessage = undefined;
  app.nextStep = undefined;
  app.events.push({ at: now.toISOString(), type: 'approved', actor: 'admin', actorName: staffName(db, staffId) });
  app.version += 1;
  return code;
}

export function requestInfo(db: MockDb, id: string, staffId: string, input: { version: number; message: string }, now: Date) {
  const app = decidable(db, id, input.version);
  const message = requireMessage(input.message);
  app.status = 'more_info';
  app.adminMessage = message;
  app.events.push({ at: now.toISOString(), type: 'info_requested', actor: 'admin', actorName: staffName(db, staffId), message });
  app.version += 1;
}

export function rejectApplication(
  db: MockDb,
  id: string,
  staffId: string,
  input: { version: number; reason: string; nextStep: string },
  now: Date,
) {
  const app = decidable(db, id, input.version);
  const reason = requireMessage(input.reason);
  const nextStep = requireMessage(input.nextStep);
  app.status = 'rejected';
  app.adminMessage = reason;
  app.nextStep = nextStep;
  app.events.push({ at: now.toISOString(), type: 'rejected', actor: 'admin', actorName: staffName(db, staffId), message: reason });
  app.version += 1;
}

export function codePage(db: MockDb, query: Query<CodeListStatus>, now: Date): CodePage {
  const rows: CodeRow[] = db.codes
    .map((c) => {
      const s = student(db, c.studentId);
      const app = db.applications.find((a) => a.id === c.applicationId);
      return {
        code: c.code,
        studentName: s.name,
        matricNumber: s.matricNumber,
        applicationId: c.applicationId,
        category: app?.category,
        issuedAt: c.issuedAt,
        validUntil: c.validUntil,
        status: codeStatusAt(c, now),
        lastUsedAt: c.lastUsedAt,
        revokedReason: c.revokedReason,
      };
    })
    .filter((r) => matches(query.q, r.studentName, r.matricNumber, r.code));
  const inCodeTab = (r: CodeRow, t: CodeListStatus) => t === 'all' || r.status === t;
  const counts = Object.fromEntries(CODE_TABS.map((t) => [t, rows.filter((r) => inCodeTab(r, t)).length])) as Record<
    CodeListStatus,
    number
  >;
  const sorted = rows
    .filter((r) => inCodeTab(r, query.status))
    // Soonest to end first; open-ended last; then by name.
    .sort((a, b) => {
      const ea = a.validUntil ?? '9999';
      const eb = b.validUntil ?? '9999';
      return ea === eb ? a.studentName.localeCompare(b.studentName) : ea.localeCompare(eb);
    });
  return page(query.status, query.q, sorted, query.offset, query.limit, counts);
}

/**
 * Revoke an active (or expiring) code. The application becomes `revoked` with the reason shown to
 * the student, and a waiting priority ticket moves to the general queue keeping its join time.
 */
export function revokeCode(db: MockDb, value: string, staffId: string, input: { reason: string }, now: Date) {
  const code = db.codes.find((c) => c.code === value);
  if (!code) throw new ServiceError('not_found');
  const state = codeStatusAt(code, now);
  if (state === 'revoked' || state === 'expired') throw new ServiceError('invalid_state');
  const reason = requireMessage(input.reason);
  code.status = 'revoked';
  code.revokedReason = reason;
  const app = db.applications.find((a) => a.id === code.applicationId);
  if (app) {
    app.status = 'revoked';
    app.adminMessage = reason;
    app.events.push({ at: now.toISOString(), type: 'revoked', actor: 'admin', actorName: staffName(db, staffId), message: reason });
    app.version += 1;
  }
  for (const ticket of db.tickets) {
    if (ticket.studentId === code.studentId && ticket.status === 'waiting' && ticket.queue === 'priority') {
      ticket.queue = 'general';
      ticket.movedToGeneral = true;
      ticket.version += 1;
    }
  }
}
