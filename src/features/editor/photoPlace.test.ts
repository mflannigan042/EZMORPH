import assert from 'node:assert/strict';
import { test } from 'node:test';

import { START_DOC } from './doc.ts';
import { photoPlace } from './photoPlace.ts';

const wide = { w: 2000, h: 1000 };

test('a photo that fits its frame has no room to move; Fill gives it room one way', () => {
  const fit = photoPlace(START_DOC, wide, null, 1000, 1000);
  assert.deepEqual([fit.overflowX, fit.overflowY], [0, 0]);
  const fill = photoPlace({ ...START_DOC, fit: 'cover' }, wide, null, 1000, 1000);
  assert.deepEqual([fill.overflowX, fill.overflowY], [500, 0]);
});

test('the far end of a slider shows the far edge of the photo', () => {
  assert.equal(photoPlace({ ...START_DOC, fit: 'cover', panX: 1 }, wide, null, 1000, 1000).dx, 0);
  assert.equal(photoPlace({ ...START_DOC, fit: 'cover', panX: -1 }, wide, null, 1000, 1000).dx, -1000);
});

test('the photo can move by the same share of itself at any drawing size', () => {
  const doc = { ...START_DOC, fit: 'cover' as const, panX: 0.4 };
  const small = photoPlace(doc, wide, null, 100, 100);
  const large = photoPlace(doc, wide, null, 1000, 1000);
  assert.ok(Math.abs(small.dx * 10 - large.dx) < 1e-6);
});
