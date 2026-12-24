// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { RULES } from '@/domain/rules';
import { sessionExpiresAt, sessionUserId, setSession, signOutNotice, touchSession } from './session';

const DAY = 86_400_000;

describe('browser session expiry', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps a remembered sign-in for the set days without a visit, then ends it once with a notice', () => {
    const start = Date.now();
    setSession('stu_ada', 'browser', { remember: true, days: 30 });
    expect(sessionUserId(start + 29 * DAY)).toBe('stu_ada');
    expect(sessionUserId(start + 31 * DAY)).toBeNull();
    expect(signOutNotice()).toBe('expired');
    expect(sessionUserId(start)).toBeNull();
    setSession('stu_ada', 'browser', { remember: true, days: 30 });
    expect(signOutNotice()).toBeNull();
  });

  it('slides: each visit restarts the count', () => {
    const start = Date.now();
    setSession('stu_ada', 'browser', { remember: true, days: 30 });
    touchSession(30, start + 20 * DAY);
    expect(sessionUserId(start + 45 * DAY)).toBe('stu_ada');
    expect(sessionExpiresAt()).toBe(start + 50 * DAY);
  });

  it('ends a sign-in without Remember me after the idle hours', () => {
    const start = Date.now();
    setSession('stu_ada', 'browser', { remember: false, days: 30 });
    expect(sessionUserId(start + (RULES.sessionIdleHours - 1) * 3_600_000)).toBe('stu_ada');
    expect(sessionUserId(start + (RULES.sessionIdleHours + 1) * 3_600_000)).toBeNull();
  });

  it('does not revive an expired session by touching it', () => {
    const start = Date.now();
    setSession('stu_ada', 'browser', { remember: true, days: 1 });
    touchSession(30, start + 2 * DAY);
    expect(sessionUserId(start + 2 * DAY)).toBeNull();
  });
});
