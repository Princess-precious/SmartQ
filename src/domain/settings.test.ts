import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, validateSettings } from './settings';

describe('validateSettings', () => {
  it('accepts the defaults', () => {
    expect(validateSettings(DEFAULT_SETTINGS)).toEqual({});
  });
  it('rejects out-of-range and fractional values', () => {
    const errors = validateSettings({
      ...DEFAULT_SETTINGS,
      rememberDays: 0,
      radiusMeters: 20,
      qrRotateSeconds: 45.5,
      autoEndMinutes: 0,
      location: { lat: 91, lng: Number.NaN },
    });
    expect(Object.keys(errors).sort()).toEqual(['autoEndMinutes', 'lat', 'lng', 'qrRotateSeconds', 'radiusMeters', 'rememberDays']);
  });
  it('allows auto-end to be off', () => {
    expect(validateSettings({ ...DEFAULT_SETTINGS, autoEndMinutes: null })).toEqual({});
  });
});
