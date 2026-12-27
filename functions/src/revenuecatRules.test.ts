import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  entitlementFromSubscriber,
  revenueCatDeleteOutcome,
  shouldWriteEntitlement,
  uidsFromEvent,
  type RcSubscriber,
} from './revenuecatRules.js';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const PAST = '2026-12-01T00:00:00Z';
const FUTURE = '2027-01-18T00:00:00Z';
const FUTURE_MS = Date.parse(FUTURE);

/** A subscriber holding one plan's entitlement (pro, ultimate or max) on one product. */
function subscriber(
  product: string,
  entitlement: { expires_date: string | null; grace_period_expires_date?: string | null },
  subscription?: Partial<NonNullable<RcSubscriber['subscriptions']>[string]>,
  plan: string = 'pro',
): RcSubscriber {
  return {
    entitlements: { [plan]: { product_identifier: product, ...entitlement } },
    subscriptions: subscription ? { [product]: { expires_date: entitlement.expires_date, ...subscription } } : {},
  };
}

test('no purchases means no plan', () => {
  for (const s of [undefined, null, {}, { entitlements: {} }]) {
    const e = entitlementFromSubscriber(s, NOW);
    assert.equal(e.pro, false);
    assert.equal(e.plan, null);
  }
});

test('only the plan entitlements count, whatever the product is called', () => {
  const s: RcSubscriber = { entitlements: { other: { product_identifier: 'ezmorph_pro_monthly', expires_date: FUTURE } } };
  assert.equal(entitlementFromSubscriber(s, NOW).pro, false);
  assert.equal(entitlementFromSubscriber(subscriber('anything_at_all', { expires_date: FUTURE }), NOW).pro, true);
});

test('the plan is the entitlement, so each plan reads back as itself', () => {
  for (const plan of ['pro', 'ultimate', 'max'] as const) {
    const e = entitlementFromSubscriber(subscriber('whatever', { expires_date: FUTURE }, { store: 'play_store' }, plan), NOW);
    assert.equal(e.pro, true);
    assert.equal(e.plan, plan);
  }
});

test('when several are active (Max also unlocks the lower ones) the highest wins', () => {
  const s: RcSubscriber = {
    entitlements: {
      pro: { product_identifier: 'ezmorph_max_monthly:base', expires_date: FUTURE },
      ultimate: { product_identifier: 'ezmorph_max_monthly:base', expires_date: FUTURE },
      max: { product_identifier: 'ezmorph_max_monthly:base', expires_date: FUTURE },
    },
  };
  assert.equal(entitlementFromSubscriber(s, NOW).plan, 'max');
  assert.equal(entitlementFromSubscriber({ entitlements: { pro: s.entitlements!.pro, ultimate: s.entitlements!.ultimate } }, NOW).plan, 'ultimate');
});

test('an expired higher plan does not hide a live lower one', () => {
  const s: RcSubscriber = {
    entitlements: {
      max: { product_identifier: 'a', expires_date: PAST },
      pro: { product_identifier: 'b', expires_date: FUTURE },
    },
  };
  assert.equal(entitlementFromSubscriber(s, NOW).plan, 'pro');
});

test('an active subscription renews at its end date', () => {
  const e = entitlementFromSubscriber(
    subscriber('ezmorph_pro_monthly:monthly', { expires_date: FUTURE }, { store: 'play_store', period_type: 'normal' }),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.plan, 'pro');
  assert.equal(e.status, 'active');
  assert.equal(e.source, 'play_store');
  assert.equal(e.renewsAt, FUTURE_MS);
  assert.equal(e.endsAt, null);
});

test('there is no trial: a store trial period reads as a normal active subscription', () => {
  const e = entitlementFromSubscriber(
    subscriber('ezmorph_pro_monthly:monthly', { expires_date: FUTURE }, { store: 'play_store', period_type: 'trial' }),
    NOW,
  );
  assert.equal(e.status, 'active');
  assert.equal('trialEndsAt' in e, false);
});

test('a canceled subscription keeps its plan until it ends and shows an end date instead of a renewal', () => {
  const e = entitlementFromSubscriber(
    subscriber('ezmorph_ultimate_monthly:monthly', { expires_date: FUTURE }, { store: 'play_store', unsubscribe_detected_at: PAST }, 'ultimate'),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.plan, 'ultimate');
  assert.equal(e.endsAt, FUTURE_MS);
  assert.equal(e.renewsAt, null);
});

test('an expired subscription gives no plan', () => {
  const e = entitlementFromSubscriber(subscriber('ezmorph_pro_monthly:monthly', { expires_date: PAST }), NOW);
  assert.equal(e.pro, false);
  assert.equal(e.plan, null);
  assert.equal(e.endsAt, null);
});

test('Google’s grace period after a failed renewal keeps the plan and reads as past_due', () => {
  const e = entitlementFromSubscriber(
    subscriber(
      'ezmorph_pro_monthly:monthly',
      { expires_date: PAST, grace_period_expires_date: FUTURE },
      { store: 'play_store', billing_issues_detected_at: PAST },
    ),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.status, 'past_due');
});

test('a billing issue inside the paid period reads as past_due', () => {
  const e = entitlementFromSubscriber(
    subscriber('ezmorph_pro_monthly:monthly', { expires_date: FUTURE }, { store: 'play_store', billing_issues_detected_at: PAST }),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.status, 'past_due');
});

test('a grant with no expiry (a promotional entitlement) is active with no dates', () => {
  const e = entitlementFromSubscriber(subscriber('promo', { expires_date: null }), NOW);
  assert.equal(e.pro, true);
  assert.equal(e.plan, 'pro');
  assert.equal(e.status, 'active');
  assert.equal(e.renewsAt, null);
  assert.equal(e.endsAt, null);
});

test('an App Store purchase is labelled app_store; anything else is labelled play_store', () => {
  assert.equal(
    entitlementFromSubscriber(subscriber('ezmorph_pro_monthly', { expires_date: FUTURE }, { store: 'app_store' }), NOW).source,
    'app_store',
  );
  assert.equal(
    entitlementFromSubscriber(subscriber('ezmorph_pro_monthly', { expires_date: FUTURE }, { store: 'promotional' }), NOW).source,
    'play_store',
  );
});

test('a store that finds no plan cannot switch off a plan another store granted', () => {
  const off = { pro: false, source: 'play_store' as const };
  assert.equal(shouldWriteEntitlement({ pro: true, source: 'stripe' }, off), false);
  assert.equal(shouldWriteEntitlement({ pro: true, source: 'play_store' }, off), true);
  assert.equal(shouldWriteEntitlement({ pro: false, source: 'stripe' }, off), true);
  assert.equal(shouldWriteEntitlement(undefined, off), true);
  assert.equal(shouldWriteEntitlement({ pro: true, source: 'play_store' }, { pro: false, source: 'stripe' }), false);
});

test('a store that grants a plan always writes', () => {
  assert.equal(shouldWriteEntitlement({ pro: true, source: 'stripe' }, { pro: true, source: 'play_store' }), true);
  assert.equal(shouldWriteEntitlement(null, { pro: true, source: 'play_store' }), true);
});

test('webhook events name the Firebase users, not RevenueCat’s anonymous IDs', () => {
  assert.deepEqual(uidsFromEvent({ app_user_id: 'uid1', original_app_user_id: 'uid1' }), ['uid1']);
  assert.deepEqual(uidsFromEvent({ app_user_id: '$RCAnonymousID:abc', aliases: ['$RCAnonymousID:abc', 'uid2'] }), ['uid2']);
  assert.deepEqual(uidsFromEvent({ transferred_from: ['a'], transferred_to: ['b', 'a'] }).sort(), ['a', 'b']);
  assert.deepEqual(uidsFromEvent(undefined), []);
  assert.deepEqual(uidsFromEvent({ app_user_id: 5 }), []);
});

test('RevenueCat delete answers: 2xx deleted, 404 absent, everything else fails', () => {
  assert.equal(revenueCatDeleteOutcome(200), 'deleted');
  assert.equal(revenueCatDeleteOutcome(204), 'deleted');
  assert.equal(revenueCatDeleteOutcome(404), 'absent');
  for (const status of [400, 401, 403, 429, 500, 503]) assert.equal(revenueCatDeleteOutcome(status), 'failed');
});

test('a store test purchase is marked as not live', () => {
  const buy = (is_sandbox?: boolean) =>
    entitlementFromSubscriber(subscriber('p', { expires_date: FUTURE }, { store: 'play_store', is_sandbox }), NOW);
  assert.equal(buy(false).live, true);
  assert.equal(buy(true).live, false);
  assert.equal(buy(true).pro, true);
  // The entitlement names a product that isn't in the purchase list: any test purchase makes it a test.
  const odd: RcSubscriber = {
    entitlements: { pro: { product_identifier: 'p:base', expires_date: FUTURE } },
    subscriptions: { p: { expires_date: FUTURE, is_sandbox: true } },
  };
  assert.equal(entitlementFromSubscriber(odd, NOW).live, false);
  assert.equal(entitlementFromSubscriber(null, NOW).live, false);
});
