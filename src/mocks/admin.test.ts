import { describe, expect, it } from 'vitest';
import type { Application } from '@/domain/types';
import { ServiceError } from '@/services/errors';
import {
  adminApplication,
  applicationPage,
  approveApplication,
  codePage,
  rejectApplication,
  requestInfo,
  revokeCode,
} from './admin';
import type { MockDb } from './db';
import { seedDb } from './seed';

const now = new Date('2026-12-22T12:00:00Z');
const UDO = 'adm_udo';
const MSG = 'Please upload a letter that shows the clinic stamp and date.';

function codeOf(fn: () => void): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof ServiceError) return error.code;
    throw error;
  }
  return undefined;
}

function withSubmitted(): { db: MockDb; app: Application } {
  const db = seedDb('empty', now);
  const app: Application = {
    id: 'app_test',
    studentId: 'stu_ada',
    status: 'submitted',
    category: 'health',
    description: 'Asthma that gets worse when standing in crowded spaces.',
    evidence: [],
    events: [
      { at: '2026-12-20T09:00:00Z', type: 'created', actor: 'student' },
      { at: '2026-12-20T10:00:00Z', type: 'submitted', actor: 'student' },
    ],
    version: 2,
  };
  db.applications.push(app);
  return { db, app };
}

describe('decisions', () => {
  it('approves with a validity and issues an active code', () => {
    const { db } = withSubmitted();
    const code = approveApplication(db, 'app_test', UDO, { version: 2, validUntil: '2027-05-30T22:59:59Z' }, now);
    const app = adminApplication(db, 'app_test');
    expect(app.status).toBe('approved');
    expect(app.code?.code).toBe(code.code);
    expect(code).toMatchObject({ status: 'active', studentId: 'stu_ada', validUntil: '2027-05-30T22:59:59Z' });
    expect(app.events.at(-1)).toMatchObject({ type: 'approved', actorName: 'Grace Udo' });
  });

  it('allows no end date but not a past one', () => {
    const { db } = withSubmitted();
    expect(codeOf(() => approveApplication(db, 'app_test', UDO, { version: 2, validUntil: '2026-01-01T00:00:00Z' }, now))).toBe(
      'invalid_state',
    );
    expect(approveApplication(db, 'app_test', UDO, { version: 2, validUntil: null }, now).validUntil).toBeNull();
  });

  it('the first decision wins; a stale version is already_decided and changes nothing', () => {
    const { db } = withSubmitted();
    requestInfo(db, 'app_test', UDO, { version: 2, message: MSG }, now);
    const before = JSON.stringify(db);
    expect(codeOf(() => rejectApplication(db, 'app_test', UDO, { version: 2, reason: MSG, nextStep: MSG }, now))).toBe(
      'already_decided',
    );
    expect(JSON.stringify(db)).toBe(before);
    expect(db.applications.find((a) => a.id === 'app_test')).toMatchObject({ status: 'more_info', adminMessage: MSG });
  });

  it('requires student-facing messages of a useful length', () => {
    const { db } = withSubmitted();
    expect(codeOf(() => requestInfo(db, 'app_test', UDO, { version: 2, message: 'blurry' }, now))).toBe('invalid_state');
    expect(codeOf(() => rejectApplication(db, 'app_test', UDO, { version: 2, reason: MSG, nextStep: ' ' }, now))).toBe(
      'invalid_state',
    );
    rejectApplication(db, 'app_test', UDO, { version: 2, reason: MSG, nextStep: MSG }, now);
    expect(db.applications.find((a) => a.id === 'app_test')).toMatchObject({ status: 'rejected', nextStep: MSG });
  });

  it('never shows drafts to admins', () => {
    const { db, app } = withSubmitted();
    app.status = 'draft';
    expect(codeOf(() => adminApplication(db, 'app_test'))).toBe('not_found');
    expect(applicationPage(db, { status: 'all', q: '', offset: 0, limit: 50 }).items.some((r) => r.id === 'app_test')).toBe(false);
  });
});

describe('lists', () => {
  it('counts tabs for the current search and lists to-review oldest first', () => {
    const { db } = withSubmitted();
    const page = applicationPage(db, { status: 'to_review', q: 'ada', offset: 0, limit: 50 });
    expect(page.items.map((r) => r.id)).toEqual(['app_test']);
    expect(page.counts.to_review).toBe(1);
    expect(page.counts.approved).toBe(0);
    expect(page.items[0]).not.toHaveProperty('description');
  });

  it('labels codes as expiring within 14 days', () => {
    const db = seedDb('empty', now);
    const code = db.codes[0];
    if (!code) throw new Error('seed has a code');
    code.validUntil = '2027-01-02T00:00:00Z';
    const page = codePage(db, { status: 'expiring', q: '', offset: 0, limit: 50 }, now);
    expect(page.items.map((r) => r.code)).toContain(code.code);
  });
});

describe('revokeCode', () => {
  it('revokes, tells the student why, and moves a waiting priority ticket to general', () => {
    const db = seedDb('empty', now);
    const code = db.codes.find((c) => c.studentId === 'stu_ibrahim');
    if (!code) throw new Error('seed has Ibrahim’s code');
    db.tickets.push({
      id: 'tkt_ib',
      number: '031',
      queue: 'priority',
      status: 'waiting',
      joinedAt: '2026-12-22T11:50:00Z',
      callCount: 0,
      version: 1,
      studentId: 'stu_ibrahim',
      studentName: 'Ibrahim',
      aheadAtJoin: 0,
    });
    revokeCode(db, code.code, UDO, { reason: MSG }, now);
    expect(code).toMatchObject({ status: 'revoked', revokedReason: MSG });
    expect(db.applications.find((a) => a.id === code.applicationId)).toMatchObject({ status: 'revoked', adminMessage: MSG });
    expect(db.tickets.find((t) => t.id === 'tkt_ib')).toMatchObject({
      queue: 'general',
      movedToGeneral: true,
      joinedAt: '2026-12-22T11:50:00Z',
    });
    expect(codeOf(() => revokeCode(db, code.code, UDO, { reason: MSG }, now))).toBe('invalid_state');
  });
});
