import assert from 'node:assert/strict';
import { test } from 'node:test';

import { customerField, isLiveKey } from './stripeMode.js';

test('only a live key counts as live', () => {
  for (const key of ['sk_live_x', 'rk_live_x', ' sk_live_x\n']) assert.equal(isLiveKey(key), true);
  for (const key of ['sk_test_x', 'rk_test_x', 'pk_live_x', '']) assert.equal(isLiveKey(key), false);
});

test('a customer from test mode is never looked up in live mode', () => {
  assert.equal(customerField(false), 'stripeCustomerId', 'accounts that tested before launch are stored here');
  assert.notEqual(customerField(true), customerField(false));
});
