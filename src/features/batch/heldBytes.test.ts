/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HELD_BYTES_CAP, heldBytesExceeded } from './heldBytes.ts';

test('the cap is 400 MB', () => {
  assert.equal(HELD_BYTES_CAP, 400 * 1024 * 1024);
});

test('a total at or under the cap is fine, one byte over is not', () => {
  assert.equal(heldBytesExceeded(0, 100, 100), false);
  assert.equal(heldBytesExceeded(60, 40, 100), false);
  assert.equal(heldBytesExceeded(60, 41, 100), true);
});

test('the default cap applies when none is given', () => {
  assert.equal(heldBytesExceeded(HELD_BYTES_CAP - 10, 10), false);
  assert.equal(heldBytesExceeded(HELD_BYTES_CAP - 10, 11), true);
});
