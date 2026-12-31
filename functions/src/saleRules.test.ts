import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isForeignSale, saleBlockers } from './saleRules.js';

const READY = { emails: true, address: true, termsBox: true };

test('test purchases are never held back', () => {
  assert.deepEqual(saleBlockers(false, { emails: false, address: false, termsBox: false }), []);
});

test('real sales wait for the emails, the seller’s address and Stripe’s Terms box', () => {
  assert.deepEqual(saleBlockers(true, READY), []);
  for (const missing of ['emails', 'address', 'termsBox'] as const) {
    assert.equal(saleBlockers(true, { ...READY, [missing]: false }).length, 1, missing);
  }
});

test('only a known country outside the United States is refused', () => {
  assert.equal(isForeignSale('US'), false);
  assert.equal(isForeignSale('CA'), true);
  assert.equal(isForeignSale(null), false);
  assert.equal(isForeignSale(undefined), false);
});
