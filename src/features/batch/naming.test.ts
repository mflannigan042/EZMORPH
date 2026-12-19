/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { outputName } from './naming.ts';

const base = { presetId: 'ig-portrait', stamp: '20261219101500', ext: 'jpg' };

test('Index is zero padded from 1', () => {
  assert.equal(outputName({ ...base, index: 1 }), 'EZMorph-ig-portrait-20261219101500-01.jpg');
  assert.equal(outputName({ ...base, index: 12 }), 'EZMorph-ig-portrait-20261219101500-12.jpg');
});

test('Different indexes never share a name', () => {
  const names = new Set(Array.from({ length: 1200 }, (_, i) => outputName({ ...base, index: i + 1 })));
  assert.equal(names.size, 1200);
});

test('Padding grows past two digits instead of colliding', () => {
  assert.ok(outputName({ ...base, index: 100 }).endsWith('-100.jpg'));
  assert.ok(outputName({ ...base, index: 1000 }).endsWith('-1000.jpg'));
  assert.notEqual(outputName({ ...base, index: 100 }), outputName({ ...base, index: 10 }));
});
