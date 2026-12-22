import { describe, expect, it } from 'vitest';
import type { StaffTicketView } from '@/domain/types';
import { formatElapsed, missedState, speakElapsed } from './staff';

const called = (over: Partial<StaffTicketView> = {}): StaffTicketView => ({
  id: 't',
  number: '042',
  queue: 'general',
  status: 'called',
  studentName: 'Ada',
  joinedAt: '2026-12-22T11:00:00Z',
  callCount: 1,
  firstCalledAt: '2026-12-22T12:00:00Z',
  ...over,
});

describe('staff helpers', () => {
  it('formats elapsed time', () => {
    expect(formatElapsed(65_000)).toBe('1:05');
    expect(formatElapsed(3_730_000)).toBe('1:02:10');
    expect(formatElapsed(-5)).toBe('0:00');
    expect(speakElapsed(65_000)).toBe('1 minute 5 seconds');
    expect(speakElapsed(0)).toBe('0 seconds');
  });

  it('allows missed after a second call or two minutes', () => {
    const at = (s: number) => new Date(Date.parse('2026-12-22T12:00:00Z') + s * 1000);
    expect(missedState(called(), at(30))).toEqual({ allowed: false, waitMs: 90_000 });
    expect(missedState(called(), at(120))).toEqual({ allowed: true });
    expect(missedState(called({ callCount: 2 }), at(5))).toEqual({ allowed: true });
  });
});
