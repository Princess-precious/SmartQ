import { describe, expect, it } from 'vitest';
import {
  checkPriorityCode,
  generatePriorityCode,
  isWellFormedPriorityCode,
  normalizePriorityCode,
} from './priorityCode';
import type { PriorityCode } from './types';

const now = new Date('2026-12-22T12:00:00Z');
const record: PriorityCode = {
  code: '7K4M-29QX',
  studentId: 's1',
  applicationId: 'a1',
  issuedAt: '2026-10-01T09:00:00Z',
  validUntil: '2027-05-30T23:59:59Z',
  status: 'active',
};

describe('priority codes', () => {
  it('generates well-formed codes', () => {
    for (let i = 0; i < 50; i += 1) expect(isWellFormedPriorityCode(generatePriorityCode())).toBe(true);
  });

  it('normalises what students type or paste', () => {
    expect(normalizePriorityCode(' 7k4m 29qx ')).toBe('7K4M-29QX');
    expect(normalizePriorityCode('7k4m-29qx')).toBe('7K4M-29QX');
  });

  it('accepts the owner and nobody else', () => {
    expect(checkPriorityCode('7k4m29qx', record, 's1', now)).toEqual({ ok: true });
    expect(checkPriorityCode('7K4M-29QX', record, 's2', now)).toEqual({ ok: false, reason: 'not_yours' });
  });

  it('reports malformed, revoked and expired codes', () => {
    expect(checkPriorityCode('ABC', record, 's1', now)).toEqual({ ok: false, reason: 'malformed' });
    expect(checkPriorityCode('7K4M-29QX', { ...record, status: 'revoked' }, 's1', now)).toEqual({
      ok: false,
      reason: 'revoked',
    });
    expect(
      checkPriorityCode('7K4M-29QX', { ...record, validUntil: '2026-12-01T00:00:00Z' }, 's1', now),
    ).toEqual({ ok: false, reason: 'expired' });
    expect(checkPriorityCode('7K4M-29QX', undefined, 's1', now)).toEqual({ ok: false, reason: 'not_found' });
  });

  it('treats a null end date as no expiry', () => {
    expect(checkPriorityCode('7K4M-29QX', { ...record, validUntil: null }, 's1', now)).toEqual({ ok: true });
  });
});
