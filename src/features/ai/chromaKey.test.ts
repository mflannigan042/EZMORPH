/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { chromaKey, looksCutOut } from './chromaKey.ts';

/** A w x h picture filled by `paint(x, y)` returning [r, g, b]. */
function picture(w: number, h: number, paint: (x: number, y: number) => number[]): Uint8Array {
  const px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b] = paint(x, y);
      px.set([r, g, b, 255], (y * w + x) * 4);
    }
  }
  return px;
}
const at = (data: Uint8ClampedArray, w: number, x: number, y: number) => Array.from(data.slice((y * w + x) * 4, (y * w + x) * 4 + 4));

test('pure green becomes transparent and the subject stays exactly as it was', () => {
  const w = 20;
  const px = picture(w, 20, (x, y) => (x >= 6 && x < 14 && y >= 6 && y < 14 ? [180, 90, 60] : [0, 255, 0]));
  const r = chromaKey(px, w, 20);
  assert.deepEqual(at(r.data, w, 0, 0), [0, 0, 0, 0]);
  assert.deepEqual(at(r.data, w, 10, 10), [180, 90, 60, 255]);
  assert.ok(Math.abs(r.clear - (400 - 64) / 400) < 1e-9);
  assert.ok(Math.abs(r.solid - 64 / 400) < 1e-9);
  assert.equal(looksCutOut(r), true);
});

test('a slightly off green (compression noise) is still removed', () => {
  const w = 10;
  const px = picture(w, 10, (x, y) => (x < 5 ? [12, 238, 20] : [200, 40, 40]));
  const r = chromaKey(px, w, 10);
  assert.equal(at(r.data, w, 1, 4)[3], 0);
  assert.equal(at(r.data, w, 8, 4)[3], 255);
});

test('a pixel half green gets partial transparency and loses the green from its colour', () => {
  // Grey subject (60,60,60) half covered by green background: (30,157,30).
  const px = new Uint8Array([30, 157, 30, 255]);
  const r = chromaKey(px, 1, 1);
  const [R, G, B, A] = at(r.data, 1, 0, 0);
  assert.ok(A > 60 && A < 200, `alpha ${A}`);
  assert.ok(R > 55 && R < 100, `colour restored: ${R}`);
  assert.ok(G <= Math.max(R, B), `no green left: ${G}`);
});

test('green spill on the rim is removed, but green far from the background is kept', () => {
  const w = 24;
  // A muted olive subject (60,70,50) next to the green screen.
  const px = picture(w, 12, (x) => (x < 12 ? [0, 255, 0] : [60, 70, 50]));
  const r = chromaKey(px, w, 12);
  const rim = at(r.data, w, 12, 6); // next to the green screen: spill removed
  assert.ok(rim[1] <= Math.max(rim[0], rim[2]) + 1, `rim green ${rim}`);
  const inside = at(r.data, w, 22, 6); // far from the edge: untouched
  assert.deepEqual(inside, [60, 70, 50, 255]);
});

test('white, black and skin tones are never keyed out', () => {
  const colours = [[255, 255, 255], [0, 0, 0], [224, 172, 105], [120, 120, 120], [0, 0, 255], [255, 0, 0]];
  for (const c of colours) {
    const r = chromaKey(new Uint8Array([...c, 255]), 1, 1);
    assert.equal(r.data[3], 255, `${c} lost alpha`);
  }
});

test('existing transparency in the input is respected', () => {
  const r = chromaKey(new Uint8Array([200, 50, 50, 0]), 1, 1);
  assert.equal(r.data[3], 0);
});

test('an all-green or all-subject picture is not a cut-out', () => {
  const allGreen = chromaKey(picture(8, 8, () => [0, 255, 0]), 8, 8);
  assert.equal(looksCutOut(allGreen), false);
  const noGreen = chromaKey(picture(8, 8, () => [90, 60, 40]), 8, 8);
  assert.equal(looksCutOut(noGreen), false);
});

test('size must match the pixel data', () => {
  assert.throws(() => chromaKey(new Uint8Array(12), 2, 2));
});
