import type { SettingsPatch } from './types';

/** Allowed ranges for each setting. The server enforces the same limits. */
export const SETTING_LIMITS = {
  rememberDays: { min: 1, max: 90 },
  /** Phone GPS indoors is often 20–100 m off, so tighter than 50 m turns students away wrongly. */
  radiusMeters: { min: 50, max: 2000 },
  qrRotateSeconds: { min: 30, max: 900 },
  autoEndMinutes: { min: 1, max: 60 },
} as const;

/** Clifford University, Owerrinta, Abia State. Replace with the cafeteria's own point in Settings. */
export const DEFAULT_SETTINGS: SettingsPatch = {
  requireApproval: true,
  rememberDays: 30,
  location: { lat: 5.2817, lng: 7.4119 },
  radiusMeters: 150,
  requireLocation: true,
  qrRotateSeconds: 60,
  autoEndMinutes: null,
};

export type SettingsField = 'rememberDays' | 'radiusMeters' | 'qrRotateSeconds' | 'autoEndMinutes' | 'lat' | 'lng';

function inRange(value: number, { min, max }: { min: number; max: number }): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

/** Field problems in plain words, or an empty object when the settings can be saved. */
export function validateSettings(s: SettingsPatch): Partial<Record<SettingsField, string>> {
  const errors: Partial<Record<SettingsField, string>> = {};
  const L = SETTING_LIMITS;
  if (!inRange(s.rememberDays, L.rememberDays)) errors.rememberDays = `Use a whole number of days from ${L.rememberDays.min} to ${L.rememberDays.max}.`;
  if (!inRange(s.radiusMeters, L.radiusMeters)) errors.radiusMeters = `Use ${L.radiusMeters.min} to ${L.radiusMeters.max} metres.`;
  if (!inRange(s.qrRotateSeconds, L.qrRotateSeconds)) errors.qrRotateSeconds = `Use ${L.qrRotateSeconds.min} to ${L.qrRotateSeconds.max} seconds.`;
  if (s.autoEndMinutes !== null && !inRange(s.autoEndMinutes, L.autoEndMinutes)) {
    errors.autoEndMinutes = `Use ${L.autoEndMinutes.min} to ${L.autoEndMinutes.max} minutes, or turn it off.`;
  }
  if (!Number.isFinite(s.location.lat) || Math.abs(s.location.lat) > 90) errors.lat = 'Latitude is a number from -90 to 90.';
  if (!Number.isFinite(s.location.lng) || Math.abs(s.location.lng) > 180) errors.lng = 'Longitude is a number from -180 to 180.';
  return errors;
}
