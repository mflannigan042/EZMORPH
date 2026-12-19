/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clampSplit } from './compareSplit.ts';

test('The split stays between 0 and 1', () => {
  assert.equal(clampSplit(-5, 200), 0);
  assert.equal(clampSplit(100, 200), 0.5);
  assert.equal(clampSplit(999, 200), 1);
});

test('Before the view has a width the divider sits in the middle', () => {
  assert.equal(clampSplit(10, 0), 0.5);
});
