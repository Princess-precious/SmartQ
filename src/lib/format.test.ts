import { describe, expect, it } from 'vitest';
import { formatBytes, formatTime, formatWait, initials, minutesBetween, counterName } from './format';

describe('format', () => {
  it('makes initials from long and hyphenated names', () => {
    expect(initials('Ada Nwosu')).toBe('AN');
    expect(initials('Chidinma Oluwaseun-Adebayo Okonkwo-Eze')).toBe('CE');
    expect(initials('Ada')).toBe('A');
    expect(initials('  ')).toBe('?');
  });

  it('formats wait estimates as ranges, never exact', () => {
    expect(formatWait({ kind: 'range', minMinutes: 10, maxMinutes: 15 })).toEqual({
      parts: [{ value: '10–15', unit: 'min' }],
      spoken: '10 to 15 minutes',
    });
    expect(formatWait({ kind: 'under', maxMinutes: 5 }).spoken).toBe('under 5 minutes');
    expect(formatWait({ kind: 'paused', reason: 'no_counters' }).spoken).toContain('no counters');
  });

  it('formats times with a lowercase meridiem', () => {
    expect(formatTime(new Date(2026, 11, 22, 16, 44).toISOString())).toBe('4:44 pm');
    expect(formatTime(new Date(2026, 11, 22, 10, 31, 5).toISOString(), true)).toBe('10:31:05 am');
  });

  it('formats sizes and durations', () => {
    expect(formatBytes(412_880)).toBe('403 KB');
    expect(formatBytes(2_814_331)).toBe('2.7 MB');
    expect(minutesBetween('2026-12-22T12:00:00Z', '2026-12-22T12:14:20Z')).toBe(14);
  });
});

describe('counterName', () => {
  it('names bare numbers as counters', () => {
    expect(counterName('2')).toBe('counter 2');
    expect(counterName('Drinks')).toBe('Drinks');
    expect(counterName(undefined)).toBe('the counter');
  });
});

describe('formatWait hours', () => {
  it('switches to whole hours for long waits', () => {
    expect(formatWait({ kind: 'range', minMinutes: 235, maxMinutes: 360 })).toEqual({
      parts: [{ value: '3–6', unit: 'h' }],
      spoken: '3 to 6 hours',
    });
    expect(formatWait({ kind: 'range', minMinutes: 60, maxMinutes: 75 }).parts[0]?.unit).toBe('min');
  });
});
