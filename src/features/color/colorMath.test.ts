/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hslToHsva, hsvaToHsl, hsvaToRgba, parseColor, parseHex, rgbaToHex, rgbaToHsva } from './colorMath.ts';

test('parses short and long hex, and refuses anything else', () => {
  assert.deepEqual(parseHex('#F08'), { r: 255, g: 0, b: 136, a: 1 });
  assert.deepEqual(parseHex('12345680'), { r: 18, g: 52, b: 86, a: 128 / 255 });
  assert.equal(parseHex('#12345'), null);
});

test('still reads the rgba() colours older projects saved', () => {
  assert.deepEqual(parseColor('rgba(18, 52, 86, 0.4)'), { r: 18, g: 52, b: 86, a: 0.4 });
  assert.throws(() => parseColor('not a color'), /Unsupported color value/);
});

test('writes alpha only when asked and below full opacity', () => {
  const c = { r: 18, g: 52, b: 86, a: 0.5 };
  assert.equal(rgbaToHex(c), '#123456');
  assert.equal(rgbaToHex(c, true), '#12345680');
  assert.equal(rgbaToHex({ ...c, a: 1 }, true), '#123456');
});

test('a colour survives the trip through HSV and HSL', () => {
  for (const hex of ['#000000', '#FFFFFF', '#808080', '#FF7A59', '#2F7DE1', '#58C97A']) {
    const hsva = rgbaToHsva(parseHex(hex)!);
    assert.equal(rgbaToHex(hsvaToRgba(hsva)), hex);
  }
  assert.deepEqual(hsvaToHsl({ h: 240, s: 100, v: 100, a: 1 }), { h: 240, s: 100, l: 50 });
  assert.equal(rgbaToHex(hsvaToRgba(hslToHsva({ h: 240, s: 100, l: 50 }, 1))), '#0000FF');
});
