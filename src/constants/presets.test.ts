/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ALL_SIZES, CUSTOM_MAX, CUSTOM_MIN, SIZE_GROUPS, sizesIn } from './presets.ts';

test('ids are unique', () => {
  assert.equal(new Set(ALL_SIZES.map((p) => p.id)).size, ALL_SIZES.length);
});

test('every size is a whole number of pixels inside the custom-size limits', () => {
  for (const p of ALL_SIZES) {
    for (const v of [p.width, p.height]) {
      assert.ok(Number.isInteger(v) && v >= CUSTOM_MIN && v <= CUSTOM_MAX, `${p.id} has ${v}`);
    }
  }
});

test('every group lists at least one size', () => {
  for (const g of SIZE_GROUPS) assert.ok(sizesIn(g).length > 0, g);
});

test('nothing claims to be checked without a date', () => {
  for (const p of ALL_SIZES) {
    if (p.checked !== undefined) assert.match(p.checked, /^\d{4}-\d\d-\d\d$/, p.id);
  }
});

test('new sizes name where to re-check them', () => {
  for (const p of ALL_SIZES.filter((x) => !x.popular)) assert.ok(p.source?.startsWith('https://'), p.id);
});

test('the original quick-pick row is unchanged at 16 sizes', () => {
  assert.equal(sizesIn('Popular').length, 16);
});
