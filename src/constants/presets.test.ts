/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ALL_SIZES, CUSTOM_MAX, CUSTOM_MIN, SIZE_GROUPS, describeCheck, sourceHost, sizesIn } from './presets.ts';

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

test('a checked size points at a specific help page, not a site root', () => {
  const checked = ALL_SIZES.filter((p) => p.checked);
  assert.ok(checked.length > 0);
  for (const p of checked) {
    assert.ok(p.source?.startsWith('https://'), p.id);
    assert.ok(new URL(p.source ?? '').pathname.length > 1, `${p.id} source is only a site root`);
  }
});

test('a safe-zone note needs a source to back it', () => {
  for (const p of ALL_SIZES.filter((x) => x.safeZone)) {
    assert.ok(p.source && p.checked, p.id);
    assert.ok((p.safeZone ?? '').length > 10, p.id);
  }
});

test('Snapchat has a preset in its own tab', () => {
  const snap = sizesIn('Snapchat');
  assert.ok(snap.length >= 1);
  assert.ok(snap.every((p) => p.source?.startsWith('https://')));
});

test('describeCheck says whether a size was compared', () => {
  assert.equal(describeCheck({ source: undefined, checked: undefined }), null);
  assert.equal(
    describeCheck({ source: 'https://www.example.com/help/a', checked: '2026-12-18' }),
    'Compared with example.com on 2026-12-18.',
  );
  assert.match(describeCheck({ source: 'https://help.x.com' }) ?? '', /^Not yet compared with help\.x\.com/);
  assert.equal(sourceHost('http://nope'), null);
});
