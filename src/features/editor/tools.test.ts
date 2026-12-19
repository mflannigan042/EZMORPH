/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isToolId, TOOL_IDS } from './tools.ts';

test('a tool id is one of the eight workspace tools', () => {
  assert.equal(isToolId('compress'), true);
  assert.equal(isToolId('resize'), true);
  assert.equal(TOOL_IDS.length, 8);
});

test('anything else is not a tool id', () => {
  assert.equal(isToolId('crop'), false);
  assert.equal(isToolId(undefined), false);
  assert.equal(isToolId(null), false);
  assert.equal(isToolId(3), false);
});
