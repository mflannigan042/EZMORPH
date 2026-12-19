/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { originalOutputSize } from './originalSize.ts';

const MAX = 17_000_000;

test('an upright photo keeps its own pixels', () => {
  assert.deepEqual(originalOutputSize(4000, 3000, 0, null), { width: 4000, height: 3000, scaled: false });
});

test('a quarter turn swaps width and height', () => {
  const s = originalOutputSize(4000, 3000, 90, null);
  assert.deepEqual([s.width, s.height], [3000, 4000]);
  const t = originalOutputSize(4000, 3000, 270, null);
  assert.deepEqual([t.width, t.height], [3000, 4000]);
  const u = originalOutputSize(4000, 3000, 180, null);
  assert.deepEqual([u.width, u.height], [4000, 3000]);
});

test('a crop ratio trims the long side', () => {
  const s = originalOutputSize(4000, 3000, 0, 1);
  assert.deepEqual([s.width, s.height, s.scaled], [3000, 3000, false]);
});

test('rotation and crop together crop the turned photo', () => {
  const s = originalOutputSize(4000, 3000, 90, 1);
  assert.deepEqual([s.width, s.height], [3000, 3000]);
  const t = originalOutputSize(4000, 3000, 90, 16 / 9);
  assert.equal(t.width, 3000);
  assert.equal(t.height, Math.round(3000 / (16 / 9)));
});

test('a 24 MP photo is scaled down proportionally to the 17 MP cap', () => {
  const s = originalOutputSize(6000, 4000, 0, null);
  assert.equal(s.scaled, true);
  assert.ok(s.width * s.height <= MAX);
  assert.ok(Math.abs(s.width / s.height - 1.5) / 1.5 < 0.005);
});

test('exactly 17 MP is not scaled', () => {
  const s = originalOutputSize(4000, 4250, 0, null);
  assert.deepEqual([s.width, s.height, s.scaled], [4000, 4250, false]);
});

test('a 1 x 1 photo stays 1 x 1', () => {
  assert.deepEqual(originalOutputSize(1, 1, 0, null), { width: 1, height: 1, scaled: false });
});

test('a tiny photo with a wide crop never drops below 1 x 1 or to a fraction', () => {
  const s = originalOutputSize(2, 1, 0, 16 / 9);
  assert.ok(Number.isInteger(s.width) && Number.isInteger(s.height));
  assert.ok(s.width >= 1 && s.height >= 1);
  const t = originalOutputSize(1, 1, 0, 9 / 16);
  assert.ok(Number.isInteger(t.width) && Number.isInteger(t.height));
  assert.ok(t.width >= 1 && t.height >= 1);
});

test('a very long thin photo scaled to the cap keeps both sides at least 1', () => {
  const s = originalOutputSize(60000, 1, 0, null, 1000);
  assert.ok(s.width >= 1 && s.height >= 1);
  assert.ok(s.width * s.height <= 1000);
  assert.equal(s.scaled, true);
});

test('a custom cap is honoured', () => {
  const s = originalOutputSize(1000, 1000, 0, null, 250_000);
  assert.deepEqual([s.width, s.height, s.scaled], [500, 500, true]);
});
