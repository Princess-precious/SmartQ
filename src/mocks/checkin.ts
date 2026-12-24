import { checkInCode, checkInWindow } from '@/domain/checkin';

/** Mock only. A real server keeps its signing key secret and uses an HMAC. */
export const CHECKIN_SECRET = 'smartq-mock-checkin';

export function currentCheckInCode(rotateSeconds: number, nowMs: number = Date.now()): string {
  return checkInCode(CHECKIN_SECRET, checkInWindow(nowMs, rotateSeconds));
}
