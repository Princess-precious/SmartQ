import { describe, expect, it } from 'vitest';
import { codeFromScan } from './scanPass';

describe('codeFromScan', () => {
  it('reads our check-in URL and typed codes', () => {
    expect(codeFromScan('https://smartq.example/check-in?code=K7M2QX')).toBe('K7M2QX');
    expect(codeFromScan('http://localhost:3100/check-in/?code=k7m2qx')).toBe('K7M2QX');
    expect(codeFromScan(' k7m 2qx ')).toBe('K7M2QX');
  });
  it('rejects other QR codes', () => {
    expect(codeFromScan('https://example.com/menu')).toBeNull();
    expect(codeFromScan('WIFI:S:Cafe;T:WPA;P:secret;;')).toBeNull();
  });
});
