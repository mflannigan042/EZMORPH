/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Colors } from './theme.ts';

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const PAIRS: [string, string][] = [
  ['cream', 'ink'],
  ['cream', 'panel'],
  ['muted', 'panel'],
  ['muted', 'raised'],
  ['onChipOn', 'chipOn'],
  ['onEmber', 'emberStart'],
  ['onEmber', 'emberEnd'],
  ['glow', 'panel'],
  ['danger', 'panel'],
];

for (const [fg, bg] of PAIRS) {
  test(`${fg} on ${bg} is at least 4.5:1`, () => {
    const c = Colors as Record<string, string>;
    assert.ok(c[fg] && c[bg], `missing token ${fg} or ${bg}`);
    assert.ok(ratio(c[fg], c[bg]) >= 4.5, `${fg} on ${bg} is ${ratio(c[fg], c[bg]).toFixed(2)}:1`);
  });
}
