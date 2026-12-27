/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NO_ADJUSTMENTS, buildMatrix, looksIn } from './looks.ts';
import { WATER_IDS, WATER_SKSL, waterFor, waterUniformList, waterUniforms } from './underwater.ts';

const BOX = { x: 10, y: 20, w: 400, h: 300 };

test('every Underwater filter draws water, and nothing else does', () => {
  assert.deepEqual(looksIn('Underwater').map((l) => l.id).sort(), [...WATER_IDS].sort());
  for (const id of ['original', 'underwater', 'toString', 'nope']) assert.equal(waterFor(id), null);
});

test('no strength means no water', () => {
  assert.equal(waterFor('deep-dive', 0), null);
  assert.equal(waterFor('deep-dive', 50)?.strength, 0.5);
  assert.equal(waterFor('deep-dive', 500)?.strength, 1);
});

test('the shader inputs are listed in the order the shader declares them', () => {
  const declared = [...WATER_SKSL.matchAll(/^uniform (float\d?) (\w+);/gm)];
  const water = waterFor('reef-light')!;
  const inputs = waterUniforms(water, BOX);
  assert.deepEqual(Object.keys(inputs), declared.map((d) => d[2]));
  Object.values(inputs).forEach((v, i) => assert.equal([v].flat().length, Number(declared[i][1].slice(5) || 1), declared[i][2]));
  assert.ok(waterUniformList(water, BOX).every(Number.isFinite));
});

test('the water carries the adjustments but not the flat tint', () => {
  const warm = { ...NO_ADJUSTMENTS, exposure: 40, warmth: 30 };
  assert.deepEqual(waterFor('deep-dive', 100, warm)?.matrix, buildMatrix('original', warm));
  assert.deepEqual(waterFor('deep-dive')?.matrix, buildMatrix('original', NO_ADJUSTMENTS));
  const { toRed, toBlue } = waterUniforms(waterFor('deep-dive', 100, warm)!, BOX);
  const m = buildMatrix('original', warm);
  assert.deepEqual(toRed, [m[0], m[1], m[2], m[4]]);
  assert.deepEqual(toBlue, [m[10], m[11], m[12], m[14]]);
});

test('gray turns to water while skin stays warm', () => {
  const apply = (m: number[], [r, g, b]: number[]) => [0, 1, 2].map((i) => m[i * 5] * r + m[i * 5 + 1] * g + m[i * 5 + 2] * b + m[i * 5 + 4]);
  for (const id of WATER_IDS) {
    const m = buildMatrix(id, NO_ADJUSTMENTS);
    const gray = apply(m, [0.6, 0.6, 0.6]);
    assert.ok(gray[0] < gray[1] - 0.05 && gray[0] < gray[2] - 0.05, `${id} leaves gray at ${gray}`);
    const skin = apply(m, [0.88, 0.69, 0.57]);
    assert.ok(skin[0] > skin[2] + 0.05, `${id} turns skin to ${skin}`);
  }
});
