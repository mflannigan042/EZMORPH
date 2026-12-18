/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Colors } from './theme.ts';

/** WCAG 2.x relative luminance and contrast ratio. */
const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

type Token = keyof typeof Colors;

/** Text and the backgrounds it is drawn on. WCAG 1.4.3 AA asks for 4.5:1 for text this size. */
const TEXT: [Token, Token[]][] = [
  ['cream', ['ink', 'panel', 'raised', 'selected', 'planSelected']],
  ['muted', ['ink', 'panel', 'raised', 'selected', 'planSelected']],
  ['danger', ['ink', 'panel', 'raised']],
  ['glow', ['ink', 'panel']], // links
  ['emberHot', ['ink', 'panel', 'planSelected']],
  ['ember', ['ink', 'panel', 'raised']],
  ['onEmber', ['ember', 'emberHot']], // text on the orange buttons and badges
];

/** Borders and marks a person needs to see to find or read a control. WCAG 1.4.11 asks for 3:1. */
const NON_TEXT: [Token, Token[]][] = [
  ['edge', ['ink', 'panel', 'raised']], // input and sticker-button borders
  ['ember', ['ink', 'panel', 'raised']], // selected chip border, active tab line
  ['emberHot', ['ink', 'panel']], // selected plan border, focus color
];

test('text colors meet 4.5:1 on every background they are used on', () => {
  for (const [fg, bgs] of TEXT)
    for (const bg of bgs)
      assert.ok(contrast(Colors[fg], Colors[bg]) >= 4.5, `${fg} on ${bg} is ${contrast(Colors[fg], Colors[bg]).toFixed(2)}:1`);
});

test('control borders and selection marks meet 3:1', () => {
  for (const [fg, bgs] of NON_TEXT)
    for (const bg of bgs)
      assert.ok(contrast(Colors[fg], Colors[bg]) >= 3, `${fg} on ${bg} is ${contrast(Colors[fg], Colors[bg]).toFixed(2)}:1`);
});

test('the contrast function matches known values', () => {
  assert.equal(contrast('#000000', '#FFFFFF').toFixed(2), '21.00');
  assert.equal(contrast('#777777', '#FFFFFF').toFixed(2), '4.48');
});
