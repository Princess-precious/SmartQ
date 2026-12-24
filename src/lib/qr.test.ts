import jsQR from 'jsqr';
import qrcode from 'qrcode-generator';
import { describe, expect, it } from 'vitest';
import { codeFromScan } from './scanPass';

/** The same matrix QrCode draws, rasterised, read back by the scanner's fallback decoder. */
function decode(text: string): string | null {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const scale = 8;
  const size = (count + 8) * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (!qr.isDark(r, c)) continue;
      for (let y = 0; y < scale; y += 1) {
        for (let x = 0; x < scale; x += 1) {
          const i = (((r + 4) * scale + y) * size + (c + 4) * scale + x) * 4;
          data[i] = data[i + 1] = data[i + 2] = 0;
        }
      }
    }
  }
  return jsQR(data, size, size)?.data ?? null;
}

describe('check-in QR round trip', () => {
  it('decodes with jsQR to a code the scanner accepts', () => {
    const url = 'https://smartq.example/check-in?code=YN43E7';
    const read = decode(url);
    expect(read).toBe(url);
    expect(codeFromScan(read ?? '')).toBe('YN43E7');
  });
});
