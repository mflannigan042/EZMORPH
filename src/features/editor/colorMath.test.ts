/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { colorFromHsva, colorHex, colorToHsva, parseColor } from './colorMath.ts';

test('parses hex and rgba colors', () => {
  assert.deepEqual(parseColor('#F08'), { r: 255, g: 0, b: 136, a: 1 });
  assert.deepEqual(parseColor('rgba(18, 52, 86, 0.4)'), { r: 18, g: 52, b: 86, a: 0.4 });
});

test('converts hue wheel values and opacity to an RGBA color', () => {
  assert.equal(colorFromHsva({ hue: 240, saturation: 1, value: 1, alpha: 0.5 }), 'rgba(0, 0, 255, 0.5)');
  assert.deepEqual(colorToHsva('rgba(0, 0, 255, 0.5)'), { hue: 240, saturation: 1, value: 1, alpha: 0.5 });
});

test('keeps achromatic colors and formats custom colors for the UI', () => {
  assert.deepEqual(colorToHsva('#808080'), { hue: 0, saturation: 0, value: 128 / 255, alpha: 1 });
  assert.equal(colorHex('rgba(18, 52, 86, 0.4)'), '#123456');
});

test('rejects unsupported color strings instead of silently substituting a color', () => {
  assert.throws(() => parseColor('not a color'), /Unsupported color value/);
});
