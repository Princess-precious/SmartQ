/**
 * Check-in codes. The cafeteria screen shows a QR code (and the same six characters as text) that
 * changes every `qrRotateSeconds`. The previous code is still accepted, so a scan just before a change
 * works. A photo shared from outside stops working within two changes.
 */

/** No 0/O, 1/I/L: the code may be typed from the screen. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const CHECKIN_CODE_LENGTH = 6;

/** FNV-1a, enough to stand in for an HMAC in the mock. The server uses a real HMAC. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function signature(secret: string, value: string, length = CHECKIN_CODE_LENGTH): string {
  let out = '';
  let seed = `${secret}:${value}`;
  while (out.length < length) {
    let h = hash(seed);
    for (let i = 0; i < 4 && out.length < length; i += 1) {
      out += ALPHABET[h % ALPHABET.length];
      h = Math.floor(h / ALPHABET.length);
    }
    seed += out;
  }
  return out;
}

export function checkInWindow(nowMs: number, rotateSeconds: number): number {
  return Math.floor(nowMs / (rotateSeconds * 1000));
}

export function checkInCode(secret: string, window: number): string {
  return signature(secret, `checkin:${window}`);
}

/** Upper-case, without spaces or dashes. */
export function normalizeCheckInCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export type CodeCheck = 'ok' | 'expired' | 'invalid';

/** Current or previous window: ok. Up to an hour old: expired (a stale photo). Otherwise invalid. */
export function checkCheckInCode(input: string, secret: string, nowMs: number, rotateSeconds: number): CodeCheck {
  const code = normalizeCheckInCode(input);
  if (code.length !== CHECKIN_CODE_LENGTH) return 'invalid';
  const current = checkInWindow(nowMs, rotateSeconds);
  if (code === checkInCode(secret, current) || code === checkInCode(secret, current - 1)) return 'ok';
  const lookBack = Math.ceil(3600 / rotateSeconds);
  for (let w = current - 2; w >= current - lookBack; w -= 1) if (code === checkInCode(secret, w)) return 'expired';
  return 'invalid';
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface GeoReading extends GeoPoint {
  /** Metres, as reported by the device (95% radius). */
  accuracy: number;
}

/** Great-circle distance in metres. */
export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type LocationCheck = { ok: true; distance: number } | { ok: false; reason: 'too_far' | 'inaccurate'; distance: number };

/**
 * Inside the radius: ok. Outside it, a reading vaguer than the radius can't tell us either way
 * (`inaccurate`: try again in the open); a precise one means the student isn't there (`too_far`).
 */
export function checkLocation(reading: GeoReading, cafeteria: GeoPoint, radiusMeters: number): LocationCheck {
  const distance = Math.round(distanceMeters(reading, cafeteria));
  if (distance <= radiusMeters) return { ok: true, distance };
  return { ok: false, reason: reading.accuracy > radiusMeters ? 'inaccurate' : 'too_far', distance };
}
