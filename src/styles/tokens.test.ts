import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** Guards the contrast table in docs/design-system.md §2.3 against drift. */
const css = readFileSync(fileURLToPath(new URL('./tokens.css', import.meta.url)), 'utf8');

function primitive(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match?.[1]) throw new Error(`Missing primitive --${name}`);
  return match[1];
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(primitive(a)), luminance(primitive(b))].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

const TEXT = 4.5;
const LARGE_OR_UI = 3;

const pairs: [fg: string, bg: string, min: number][] = [
  ['snow', 'ink-950', TEXT],
  ['snow', 'ink-850', TEXT],
  ['grey-400', 'ink-850', TEXT],
  ['grey-500', 'ink-850', TEXT],
  ['grey-500', 'ink-950', TEXT],
  ['text-600', 'paper-0', TEXT],
  ['text-500', 'paper-0', TEXT],
  ['text-500', 'paper-50', TEXT],
  ['text-unit', 'paper-0', LARGE_OR_UI],
  ['snow', 'ember-400', TEXT],
  ['snow', 'ember-500', TEXT],
  ['signal-500', 'ink-950', TEXT],
  ['signal-500', 'ink-850', TEXT],
  ['signal-600', 'paper-0', LARGE_OR_UI],
  ['red-600', 'paper-0', TEXT],
  ['red-300', 'ink-850', TEXT],
  ['amber-700', 'paper-0', TEXT],
  ['amber-300', 'ink-850', TEXT],
  ['green-700', 'paper-0', TEXT],
  ['green-300', 'ink-850', TEXT],
  ['blue-700', 'paper-0', TEXT],
  ['blue-300', 'ink-850', TEXT],
  ['text-900', 'snow', TEXT],
  ['text-900', 'beige-200', TEXT],
];

describe('token contrast', () => {
  it.each(pairs)('%s on %s meets %d:1', (fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });
});
