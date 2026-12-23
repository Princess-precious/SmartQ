import { describe, expect, it } from 'vitest';
import { parseAdminStatus, parsePage, waitingFor } from './admin';

describe('admin helpers', () => {
  const now = new Date('2026-12-23T12:00:00Z');
  it('formats waiting time in the largest sensible unit', () => {
    expect(waitingFor('2026-12-23T11:40:00Z', now)).toBe('20 min');
    expect(waitingFor('2026-12-23T07:00:00Z', now)).toBe('5 h');
    expect(waitingFor('2026-12-22T12:00:00Z', now)).toBe('1 day');
    expect(waitingFor('2026-12-20T12:00:00Z', now)).toBe('3 days');
  });
  it('falls back safely on bad URL values', () => {
    expect(parseAdminStatus('nonsense')).toBe('to_review');
    expect(parseAdminStatus('revoked')).toBe('revoked');
    expect(parsePage('0')).toBe(1);
    expect(parsePage('abc')).toBe(1);
    expect(parsePage('3')).toBe(3);
  });
});

describe('code helpers', () => {
  it('describes days until an end date', async () => {
    const { daysUntil, parseCodeStatus } = await import('./admin');
    const now = new Date('2026-12-23T12:00:00Z');
    expect(daysUntil('2026-12-28T12:00:00Z', now)).toBe('in 5 days');
    expect(daysUntil('2026-12-23T13:00:00Z', now)).toBe('today');
    expect(daysUntil('2026-12-20T12:00:00Z', now)).toBe('3 days ago');
    expect(parseCodeStatus('nope')).toBe('active');
  });
});
