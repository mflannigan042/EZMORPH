/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ALL_SIZES, KB_LIMITS, SIZE_PRESETS, sizesIn } from '../../constants/presets.ts';
import { kbLimitFor, resolvePreset, sizeGroupFor } from './resolvePreset.ts';

const doc = { customW: 800, customH: 600 };

test('a platform id resolves to its size', () => {
  const p = resolvePreset({ presetId: 'ig-portrait', ...doc }, null);
  assert.deepEqual([p.id, p.width, p.height], ['ig-portrait', 1080, 1350]);
});

test('custom uses the typed size', () => {
  const p = resolvePreset({ presetId: 'custom', ...doc }, null);
  assert.deepEqual([p.id, p.name, p.width, p.height], ['custom', 'Custom size', 800, 600]);
});

test('original uses the photo size once it is known', () => {
  const p = resolvePreset({ presetId: 'original', ...doc }, { width: 3024, height: 4032 });
  assert.deepEqual([p.id, p.name, p.short, p.width, p.height, p.group], ['original', 'Original size', 'Original', 3024, 4032, 'Popular']);
});

test('original before the photo is decoded falls back to 1080 x 1080', () => {
  const p = resolvePreset({ presetId: 'original', ...doc }, null);
  assert.deepEqual([p.id, p.width, p.height], ['original', 1080, 1080]);
});

test('an unknown id falls back to the first preset', () => {
  const p = resolvePreset({ presetId: 'nope', ...doc }, { width: 10, height: 10 });
  assert.equal(p.id, SIZE_PRESETS[0].id);
});

test('a 1 x 1 original is kept', () => {
  const p = resolvePreset({ presetId: 'original', ...doc }, { width: 1, height: 1 });
  assert.deepEqual([p.width, p.height], [1, 1]);
});

test('a preset file-size ask maps to the largest limit chip within it', () => {
  assert.equal(kbLimitFor(300, KB_LIMITS), 200);
  assert.equal(kbLimitFor(500, KB_LIMITS), 500);
  assert.equal(kbLimitFor(1024, KB_LIMITS), 1024);
});

test('an ask above every limit chip pre-selects nothing', () => {
  assert.equal(kbLimitFor(2000, KB_LIMITS), null);
  assert.equal(kbLimitFor(10240, KB_LIMITS), null);
});

test('an ask below every chip uses the smallest, and no ask gives none', () => {
  assert.equal(kbLimitFor(50, KB_LIMITS), 100);
  assert.equal(kbLimitFor(undefined, KB_LIMITS), null);
  assert.equal(kbLimitFor(0, KB_LIMITS), null);
});

test('every size in the library resolves to itself, not to the first preset', () => {
  for (const p of ALL_SIZES) {
    const r = resolvePreset({ presetId: p.id, ...doc }, null);
    assert.deepEqual([r.id, r.width, r.height], [p.id, p.width, p.height], p.id);
  }
});

test('a library size keeps its notes and checked date', () => {
  const etsy = resolvePreset({ presetId: 'etsy-square-listing-photo', ...doc }, null);
  assert.ok(etsy.checked, 'the Etsy square listing photo was compared with the Etsy help page');
  assert.match(etsy.formatNote ?? '', /WebP/);
  const play = resolvePreset({ presetId: 'google-play-app-icon', ...doc }, null);
  assert.equal(play.maxKB, 1024);
});

test('a saved project opens on the destination its size belongs to', () => {
  assert.equal(sizeGroupFor('etsy-square-listing-photo'), 'Etsy');
  assert.equal(sizeGroupFor('amazon'), 'Amazon');
  assert.ok(sizesIn(sizeGroupFor('amazon')).some((p) => p.id === 'amazon'));
});

test('quick-pick sizes, Custom, Original size and unknown ids open on Popular', () => {
  for (const id of ['ig-portrait', 'youtube', 'custom', 'original', 'nope']) assert.equal(sizeGroupFor(id), 'Popular', id);
});
