/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estimateKey, isCurrent } from './estimateKey.ts';

const base = {
  enabled: true,
  hasImage: true,
  state: { zoom: 1, layers: [] },
  width: 1080,
  height: 1350,
  slides: 1,
  settings: { format: 'jpg', quality: 80, maxKB: null },
  fontsLoaded: true,
};

test('no key while off or without a photo, so nothing is measured', () => {
  assert.equal(estimateKey({ ...base, enabled: false }), null);
  assert.equal(estimateKey({ ...base, hasImage: false }), null);
});

test('the same inputs give the same key', () => {
  assert.equal(estimateKey(base), estimateKey({ ...base, state: { zoom: 1, layers: [] } }));
});

test('every input that changes the file changes the key', () => {
  const k = estimateKey(base);
  const changed = [
    { state: { zoom: 2, layers: [] } },
    { width: 1081 },
    { height: 1351 },
    { slides: 3 },
    { settings: { ...base.settings, format: 'webp' } },
    { settings: { ...base.settings, quality: 79 } },
    { settings: { ...base.settings, maxKB: 100 } },
    { fontsLoaded: false },
  ];
  for (const c of changed) assert.notEqual(estimateKey({ ...base, ...c }), k, JSON.stringify(c));
});

test('a result counts only for its own key and photo', () => {
  const img = {};
  const r = { key: 'a', image: img };
  assert.equal(isCurrent(r, 'a', img), true);
  assert.equal(isCurrent(r, 'b', img), false);
  assert.equal(isCurrent(r, 'a', {}), false);
  assert.equal(isCurrent(r, null, img), false);
  assert.equal(isCurrent(null, 'a', img), false);
});
