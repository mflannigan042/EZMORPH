/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Colors } from './theme.ts';

/** WCAG 2.x relative luminance and contrast ratio. */
const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** [foreground, background, minimum ratio]. 4.5 is for text; 3 is for field borders, slider tracks and other non-text parts (WCAG 1.4.11). */
const PAIRS: [string, string, number][] = [
  ['cream', 'ink', 4.5],
  ['cream', 'panel', 4.5],
  ['cream', 'raised', 4.5],
  ['cream', 'selected', 4.5],
  ['cream', 'planSelected', 4.5],
  ['muted', 'ink', 4.5],
  ['muted', 'panel', 4.5],
  ['muted', 'raised', 4.5],
  ['muted', 'selected', 4.5],
  ['muted', 'planSelected', 4.5],
  ['onChipOn', 'chipOn', 4.5],
  ['onEmber', 'emberStart', 4.5],
  ['onEmber', 'emberEnd', 4.5],
  ['onEmber', 'ember', 4.5],
  ['onEmber', 'emberHot', 4.5],
  ['emberHot', 'ink', 4.5],
  ['emberHot', 'panel', 4.5],
  ['emberHot', 'planSelected', 4.5],
  ['ember', 'ink', 4.5],
  ['ember', 'panel', 4.5],
  ['ember', 'raised', 4.5],
  ['glow', 'ink', 4.5],
  ['glow', 'panel', 4.5],
  ['premium', 'panel', 4.5],
  ['premium', 'raised', 4.5],
  ['danger', 'ink', 4.5],
  ['danger', 'panel', 4.5],
  ['danger', 'raised', 4.5],
  // Text-field borders and the unfilled slider track, on every surface a control sits on.
  ['control', 'ink', 3],
  ['control', 'panel', 3],
  ['control', 'raised', 3],
  ['edge', 'ink', 3],
  ['edge', 'panel', 3],
  ['edge', 'raised', 3],
  // Slider fill and thumb against the card they sit in.
  ['emberHot', 'raised', 3],
  ['cream', 'raised', 3],
  // Selected chip border, active tab line, selected plan border.
  ['ember', 'ink', 3],
  ['ember', 'panel', 3],
  ['ember', 'raised', 3],
];

for (const [fg, bg, min] of PAIRS) {
  test(`${fg} on ${bg} is at least ${min}:1`, () => {
    const c = Colors as Record<string, string>;
    assert.ok(c[fg] && c[bg], `missing token ${fg} or ${bg}`);
    assert.ok(contrast(c[fg], c[bg]) >= min, `${fg} on ${bg} is ${contrast(c[fg], c[bg]).toFixed(2)}:1, needs ${min}:1`);
  });
}

test('the contrast function matches known values', () => {
  assert.equal(contrast('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
});
