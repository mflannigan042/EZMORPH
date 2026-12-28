/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isLocked, isPremiumTool, isToolId, TOOL_IDS } from './tools.ts';

test('a tool id is one of the nine workspace tools', () => {
  assert.equal(isToolId('compress'), true);
  assert.equal(isToolId('resize'), true);
  assert.equal(isToolId('background'), true);
  assert.equal(TOOL_IDS.length, 9);
});

test('anything else is not a tool id', () => {
  assert.equal(isToolId('crop'), false);
  assert.equal(isToolId(undefined), false);
  assert.equal(isToolId(null), false);
  assert.equal(isToolId(3), false);
});

test('only Upscale and AI edits are paid, and they are locked only on Free', () => {
  assert.deepEqual(TOOL_IDS.filter(isPremiumTool), ['upscale', 'ai']);
  for (const id of TOOL_IDS) {
    assert.equal(isLocked(id, false), isPremiumTool(id), id);
    assert.equal(isLocked(id, true), false, id);
  }
  // Pages such as Batch and Home are never locked.
  assert.equal(isLocked('batch', false), false);
});
