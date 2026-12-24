import { describe, expect, it } from 'vitest';
import { ServiceError } from '@/services/errors';
import { accountPage, cleanInput, decideAccount, removeAccount } from './accounts';
import { seedDb } from './seed';

const now = new Date('2026-12-22T12:00:00Z');
const NOTE = 'Your matric number is not on the current student list.';

function codeOf(fn: () => void): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof ServiceError) return error.code;
    throw error;
  }
  return undefined;
}

describe('student accounts', () => {
  it('lists pending sign-ups oldest first with counts per tab', () => {
    const db = seedDb('normal', now);
    const page = accountPage(db, { status: 'pending', q: '', offset: 0, limit: 50 });
    expect(page.counts.pending).toBe(4);
    expect(page.counts.all).toBe(db.students.length);
    expect(page.items[0]?.name).toBe('Tari Ebiye');
  });

  it('approves and rejects only pending accounts, and needs a note to reject', () => {
    const db = seedDb('normal', now);
    decideAccount(db, 'stu_new_kemi', 'approve', 'adm_udo', now);
    expect(db.students.find((s) => s.id === 'stu_new_kemi')?.status).toBe('approved');
    expect(codeOf(() => decideAccount(db, 'stu_new_kemi', 'approve', 'adm_udo', now))).toBe('invalid_state');
    expect(codeOf(() => decideAccount(db, 'stu_new_musa', 'reject', 'adm_udo', now, 'too short'))).toBe('invalid_state');
    decideAccount(db, 'stu_new_musa', 'reject', 'adm_udo', now, NOTE);
    expect(db.students.find((s) => s.id === 'stu_new_musa')?.note).toBe(NOTE);
  });

  it('suspending cancels a waiting ticket but not while the student is at a counter', () => {
    const db = seedDb('normal', now);
    const waiting = db.tickets.find((t) => t.status === 'waiting');
    if (!waiting) throw new Error('seed has no waiting ticket');
    const s = db.students.find((x) => x.id === waiting.studentId) ?? db.students[0]!;
    s.status = 'approved';
    waiting.studentId = s.id;
    decideAccount(db, s.id, 'suspend', 'adm_udo', now, NOTE);
    expect(db.tickets.find((t) => t.id === waiting.id)?.status).toBe('cancelled');

    decideAccount(db, s.id, 'reinstate', 'adm_udo', now);
    const called = { ...waiting, id: 'tkt_x', status: 'called' as const };
    db.tickets.push(called);
    expect(codeOf(() => decideAccount(db, s.id, 'suspend', 'adm_udo', now, NOTE))).toBe('student_at_counter');
  });

  it('removes the account with its applications and codes', () => {
    const db = seedDb('normal', now);
    const files = removeAccount(db, 'stu_ibrahim', now);
    expect(db.students.some((s) => s.id === 'stu_ibrahim')).toBe(false);
    expect(db.codes.some((c) => c.studentId === 'stu_ibrahim')).toBe(false);
    expect(db.applications.some((a) => a.studentId === 'stu_ibrahim')).toBe(false);
    expect(Array.isArray(files)).toBe(true);
  });

  it('keeps matric numbers and emails unique, ignoring case', () => {
    const db = seedDb('normal', now);
    const input = { name: 'New Person', matricNumber: 'cu/22/csc/0142', email: 'x@students.clifforduni.edu.ng' };
    expect(codeOf(() => cleanInput(db, input))).toBe('matric_taken');
    expect(codeOf(() => cleanInput(db, input, 'stu_ada'))).toBeUndefined();
    expect(codeOf(() => cleanInput(db, { ...input, matricNumber: 'CU/25/CSC/9999', email: 'ADA.NWOSU@students.clifforduni.edu.ng' }))).toBe('email_taken');
  });
});
