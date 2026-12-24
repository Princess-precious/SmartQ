import { describe, expect, it } from 'vitest';
import { checkCheckInCode, checkInCode, checkInWindow, checkLocation, distanceMeters, normalizeCheckInCode } from './checkin';

const SECRET = 'test-secret';
const T = Date.UTC(2026, 11, 24, 12, 0, 0);

describe('check-in codes', () => {
  it('are six unambiguous characters that change each window', () => {
    const a = checkInCode(SECRET, checkInWindow(T, 60));
    const b = checkInCode(SECRET, checkInWindow(T + 60_000, 60));
    expect(a).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    expect(a).not.toBe(b);
  });

  it('accept the current and previous code, call older ones expired, and reject made-up ones', () => {
    const code = checkInCode(SECRET, checkInWindow(T, 60));
    expect(checkCheckInCode(code, SECRET, T, 60)).toBe('ok');
    expect(checkCheckInCode(code.toLowerCase().replace(/(...)/, '$1-'), SECRET, T, 60)).toBe('ok');
    expect(checkCheckInCode(code, SECRET, T + 60_000, 60)).toBe('ok');
    expect(checkCheckInCode(code, SECRET, T + 180_000, 60)).toBe('expired');
    expect(checkCheckInCode('ZZZZZZ', SECRET, T, 60)).toBe('invalid');
    expect(checkCheckInCode(code, 'other-secret', T, 60)).toBe('invalid');
  });

  it('normalises typed input', () => {
    expect(normalizeCheckInCode(' k7m-2qx ')).toBe('K7M2QX');
  });
});

describe('location check', () => {
  const cafeteria = { lat: 5.2817, lng: 7.4119 };
  it('measures distance', () => {
    expect(Math.round(distanceMeters(cafeteria, { lat: 5.2827, lng: 7.4119 }))).toBe(111);
  });
  it('passes inside the radius, and tells far from vague outside it', () => {
    expect(checkLocation({ lat: 5.2818, lng: 7.4119, accuracy: 20 }, cafeteria, 150).ok).toBe(true);
    expect(checkLocation({ lat: 5.2917, lng: 7.4119, accuracy: 20 }, cafeteria, 150)).toMatchObject({ ok: false, reason: 'too_far' });
    expect(checkLocation({ lat: 5.2917, lng: 7.4119, accuracy: 900 }, cafeteria, 150)).toMatchObject({ ok: false, reason: 'inaccurate' });
  });
});
