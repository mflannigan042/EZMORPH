/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { combined, entitlementFromData, plainFields } from './serverEntitlement.ts';
import { NO_ENTITLEMENT, type Entitlement } from './types.ts';

const END = Date.parse('2027-01-28T00:00:00Z');
const plan = (over: Partial<Entitlement>): Entitlement => ({ pro: true, plan: 'pro', period: 'monthly', status: 'active', source: 'stripe', renewsAt: END, endsAt: null, ...over });

test('a website plan read over REST becomes an entitlement', () => {
  const body = {
    fields: {
      pro: { booleanValue: true },
      plan: { stringValue: 'max' },
      period: { stringValue: 'yearly' },
      status: { stringValue: 'active' },
      source: { stringValue: 'stripe' },
      renewsAt: { integerValue: String(END) },
      endsAt: { nullValue: null },
      live: { booleanValue: false },
      updatedAt: { timestampValue: '2026-12-28T00:00:00Z' },
    },
  };
  assert.deepEqual(entitlementFromData(plainFields(body as never)), plan({ plan: 'max', period: 'yearly' }));
});

test('no document, or one that says no, is Free', () => {
  assert.equal(entitlementFromData(null).pro, false);
  assert.equal(entitlementFromData(plainFields(null)).pro, false);
  assert.equal(entitlementFromData({ pro: 'true' }).pro, false, 'only a real true counts');
});

test('a plan we no longer sell, or a document from before yearly plans, still counts as paid', () => {
  const old = entitlementFromData({ pro: true, plan: 'ultimate', status: 'active' });
  assert.deepEqual([old.pro, old.plan, old.period], [true, null, null]);
});

test('a website plan counts on a phone whose store has none, or can’t be asked', () => {
  const web = plan({});
  assert.equal(combined(NO_ENTITLEMENT, web), web);
  assert.equal(combined(null, web), web);
});

test('an ended store plan is not kept alive by the server’s copy of it', () => {
  const copy = plan({ source: 'play_store' });
  assert.equal(combined(NO_ENTITLEMENT, copy).pro, false);
  assert.equal(combined(null, copy), copy, 'but it counts while the store can’t be asked');
});

test('with a plan in both places the higher wins, and the store’s on a tie', () => {
  const store = plan({ source: 'play_store' });
  assert.equal(combined(store, plan({})), store);
  assert.equal(combined(store, plan({ plan: 'max' })).source, 'stripe');
  assert.equal(combined(plan({ source: 'play_store', plan: 'max' }), plan({})).plan, 'max');
});

test('nothing anywhere, or a failed check, is Free', () => {
  assert.equal(combined(null, null), NO_ENTITLEMENT);
  assert.equal(combined(NO_ENTITLEMENT, null), NO_ENTITLEMENT);
});
