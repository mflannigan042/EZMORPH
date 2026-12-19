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

/** [foreground, background, minimum ratio]. 4.5 is for text; 3 is for field borders, slider tracks and other non-text parts (WCAG 1.4.11). */
const PAIRS: [string, string, number][] = [
  ['cream', 'ink', 4.5],
  ['cream', 'panel', 4.5],
  ['cream', 'raised', 4.5],
  ['muted', 'ink', 4.5],
  ['muted', 'panel', 4.5],
  ['muted', 'raised', 4.5],
  ['onChipOn', 'chipOn', 4.5],
  ['onEmber', 'emberStart', 4.5],
  ['onEmber', 'emberEnd', 4.5],
  ['emberHot', 'panel', 4.5],
  ['glow', 'panel', 4.5],
  ['danger', 'ink', 4.5],
  ['danger', 'panel', 4.5],
  // Text-field borders and the unfilled slider track, on every surface a control sits on.
  ['control', 'ink', 3],
  ['control', 'panel', 3],
  ['control', 'raised', 3],
  // Slider fill and thumb against the card they sit in.
  ['emberHot', 'raised', 3],
  ['cream', 'raised', 3],
];

for (const [fg, bg, min] of PAIRS) {
  test(`${fg} on ${bg} is at least ${min}:1`, () => {
    const c = Colors as Record<string, string>;
    assert.ok(c[fg] && c[bg], `missing token ${fg} or ${bg}`);
    assert.ok(ratio(c[fg], c[bg]) >= min, `${fg} on ${bg} is ${ratio(c[fg], c[bg]).toFixed(2)}:1, needs ${min}:1`);
  });
}
