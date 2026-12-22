import { describe, expect, it } from 'vitest';
import { averageServiceSeconds, callingOrder, estimateWait, nextStreak } from './queue';

const base = {
  avgServiceSeconds: 60,
  openCounters: 2,
  serviceState: 'open' as const,
  queue: 'general' as const,
  priorityWaiting: 0,
};

describe('callingOrder', () => {
  it('calls priority first, then one general after two priority calls', () => {
    expect(callingOrder(['p1', 'p2', 'p3', 'p4'], ['g1', 'g2'], 0)).toEqual([
      'p1', 'p2', 'g1', 'p3', 'p4', 'g2',
    ]);
  });

  it('honours a streak carried over from earlier calls', () => {
    expect(callingOrder(['p1', 'p2'], ['g1'], 2)).toEqual(['g1', 'p1', 'p2']);
    expect(callingOrder(['p1', 'p2'], ['g1'], 1)).toEqual(['p1', 'g1', 'p2']);
  });

  it('keeps calling priority when no general student is waiting', () => {
    expect(callingOrder(['p1', 'p2', 'p3'], [], 2)).toEqual(['p1', 'p2', 'p3']);
  });

  it('handles empty and general-only queues', () => {
    expect(callingOrder([], [], 0)).toEqual([]);
    expect(callingOrder([], ['g1', 'g2'], 0)).toEqual(['g1', 'g2']);
  });
});

describe('nextStreak', () => {
  it('counts priority calls and resets on general', () => {
    expect(nextStreak(1, 'priority')).toBe(2);
    expect(nextStreak(2, 'general')).toBe(0);
  });
});

describe('averageServiceSeconds', () => {
  it('uses the default when there is no history', () => {
    expect(averageServiceSeconds([])).toBe(45);
  });
  it('uses only the latest 20 and applies the floor', () => {
    const old = Array.from({ length: 30 }, () => 600);
    const recent = Array.from({ length: 20 }, () => 10);
    expect(averageServiceSeconds([...old, ...recent])).toBe(30);
  });
});

describe('estimateWait', () => {
  it('returns a rounded range', () => {
    // 20 ahead × 60 s ÷ 2 = 10 min → 8..12 → 5..15
    expect(estimateWait({ ...base, ahead: 20 })).toEqual({
      kind: 'range', minMinutes: 5, maxMinutes: 15,
    });
  });

  it('says "next" when nobody is ahead', () => {
    expect(estimateWait({ ...base, ahead: 0 })).toEqual({ kind: 'next' });
  });

  it('uses "under" for short waits', () => {
    expect(estimateWait({ ...base, ahead: 3 })).toEqual({ kind: 'under', maxMinutes: 5 });
  });

  it('never divides by zero', () => {
    expect(estimateWait({ ...base, ahead: 10, openCounters: 0 })).toEqual({
      kind: 'paused', reason: 'no_counters',
    });
    expect(estimateWait({ ...base, ahead: 10, serviceState: 'paused' })).toEqual({
      kind: 'paused', reason: 'queue_paused',
    });
  });

  it('widens the general upper bound under priority pressure', () => {
    const calm = estimateWait({ ...base, ahead: 60 });
    const busy = estimateWait({ ...base, ahead: 60, priorityWaiting: 4 });
    expect(calm).toEqual({ kind: 'range', minMinutes: 20, maxMinutes: 40 });
    expect(busy).toEqual({ kind: 'range', minMinutes: 20, maxMinutes: 45 });
  });

  it('copes with 300 people waiting', () => {
    // 300 × 45 s ÷ 3 = 75 min → 60..90
    expect(estimateWait({ ...base, ahead: 300, avgServiceSeconds: 45, openCounters: 3 })).toEqual({
      kind: 'range', minMinutes: 60, maxMinutes: 90,
    });
  });
});
