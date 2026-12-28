/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { COPY_PX, copyIsSharp, copySize } from './previewPhoto.ts';

test('only a photo well over the limit gets a smaller copy, in the same shape', () => {
  assert.equal(copySize(1024, 768), null);
  assert.equal(copySize(2400, 1800), null);
  assert.deepEqual(copySize(4096, 3072), { w: COPY_PX, h: 1536 });
  assert.deepEqual(copySize(3000, 6000), { w: 1024, h: COPY_PX });
});

test('zoomed or cropped far in, the real photo is used', () => {
  assert.ok(copyIsSharp(4096, 3072, 0.3));
  assert.ok(!copyIsSharp(4096, 3072, 0.8));
  assert.ok(!copyIsSharp(1024, 768, 0.1), 'there is no copy');
});
