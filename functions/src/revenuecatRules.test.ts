import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  entitlementFromSubscriber,
  planFromProductId,
  revenueCatDeleteOutcome,
  shouldWriteEntitlement,
  uidsFromEvent,
  type RcSubscriber,
} from './revenuecatRules.js';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const PAST = '2026-12-01T00:00:00Z';
const FUTURE = '2027-01-18T00:00:00Z';
const FUTURE_MS = Date.parse(FUTURE);

/** A subscriber with the `pro` entitlement on one product. */
function subscriber(
  product: string,
  entitlement: { expires_date: string | null; grace_period_expires_date?: string | null },
  subscription?: Partial<NonNullable<RcSubscriber['subscriptions']>[string]>,
): RcSubscriber {
  return {
    entitlements: { pro: { product_identifier: product, ...entitlement } },
    subscriptions: subscription ? { [product]: { expires_date: entitlement.expires_date, ...subscription } } : {},
  };
}

test('no purchases means no Pro', () => {
  for (const s of [undefined, null, {}, { entitlements: {} }]) {
    const e = entitlementFromSubscriber(s, NOW);
    assert.equal(e.pro, false);
    assert.equal(e.plan, null);
  }
});

test('only the pro entitlement counts, whatever its product is called', () => {
  const s: RcSubscriber = { entitlements: { other: { product_identifier: 'ezmorph_monthly', expires_date: FUTURE } } };
  assert.equal(entitlementFromSubscriber(s, NOW).pro, false);
  assert.equal(entitlementFromSubscriber(subscriber('anything_at_all', { expires_date: FUTURE }), NOW).pro, true);
});

test('an active monthly subscription gives Pro and renews at its end date', () => {
  const e = entitlementFromSubscriber(
    subscriber('ezmorph_monthly:monthly', { expires_date: FUTURE }, { store: 'play_store', period_type: 'normal' }),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.plan, 'monthly');
  assert.equal(e.status, 'active');
  assert.equal(e.source, 'play_store');
  assert.equal(e.renewsAt, FUTURE_MS);
  assert.equal(e.endsAt, null);
  assert.equal(e.trialEndsAt, null);
});

test('a free trial is trialing and reports when it ends', () => {
  const e = entitlementFromSubscriber(
    subscriber('ezmorph_monthly:monthly', { expires_date: FUTURE }, { store: 'play_store', period_type: 'trial' }),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.status, 'trialing');
  assert.equal(e.trialEndsAt, FUTURE_MS);
  assert.equal(e.renewsAt, FUTURE_MS);
});

test('a canceled subscription keeps Pro until it ends and shows an end date instead of a renewal', () => {
  const e = entitlementFromSubscriber(
    subscriber('ezmorph_yearly:yearly', { expires_date: FUTURE }, { store: 'play_store', unsubscribe_detected_at: PAST }),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.plan, 'yearly');
  assert.equal(e.endsAt, FUTURE_MS);
  assert.equal(e.renewsAt, null);
});

test('an expired subscription gives no Pro', () => {
  const e = entitlementFromSubscriber(subscriber('ezmorph_monthly:monthly', { expires_date: PAST }), NOW);
  assert.equal(e.pro, false);
  assert.equal(e.plan, null);
  assert.equal(e.endsAt, null);
});

test('Google’s grace period after a failed renewal keeps Pro and reads as past_due', () => {
  const e = entitlementFromSubscriber(
    subscriber(
      'ezmorph_monthly:monthly',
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
    subscriber('ezmorph_monthly:monthly', { expires_date: FUTURE }, { store: 'play_store', billing_issues_detected_at: PAST }),
    NOW,
  );
  assert.equal(e.pro, true);
  assert.equal(e.status, 'past_due');
});

test('Lifetime has no expiry and never renews', () => {
  const e = entitlementFromSubscriber(subscriber('ezmorph_lifetime', { expires_date: null }), NOW);
  assert.equal(e.pro, true);
  assert.equal(e.plan, 'lifetime');
  assert.equal(e.status, 'lifetime');
  assert.equal(e.renewsAt, null);
  assert.equal(e.endsAt, null);
});

test('an unknown product still gives Pro, with no plan label', () => {
  const e = entitlementFromSubscriber(subscriber('mystery', { expires_date: FUTURE }, { store: 'play_store' }), NOW);
  assert.equal(e.pro, true);
  assert.equal(e.plan, null);
});

test('an App Store purchase is labelled app_store; anything else is labelled play_store', () => {
  assert.equal(
    entitlementFromSubscriber(subscriber('ezmorph_monthly', { expires_date: FUTURE }, { store: 'app_store' }), NOW).source,
    'app_store',
  );
  assert.equal(
    entitlementFromSubscriber(subscriber('ezmorph_monthly', { expires_date: FUTURE }, { store: 'promotional' }), NOW).source,
    'play_store',
  );
});

test('plans are read from the start of the product ID', () => {
  assert.equal(planFromProductId('ezmorph_monthly'), 'monthly');
  assert.equal(planFromProductId('ezmorph_yearly:yearly-base'), 'yearly');
  assert.equal(planFromProductId('EZMORPH_LIFETIME'), 'lifetime');
  assert.equal(planFromProductId('other_monthly'), null);
  assert.equal(planFromProductId(null), null);
});

test('a store that finds no Pro cannot switch off Pro another store granted', () => {
  const off = { pro: false, source: 'play_store' as const };
  assert.equal(shouldWriteEntitlement({ pro: true, source: 'stripe' }, off), false);
  assert.equal(shouldWriteEntitlement({ pro: true, source: 'play_store' }, off), true);
  assert.equal(shouldWriteEntitlement({ pro: false, source: 'stripe' }, off), true);
  assert.equal(shouldWriteEntitlement(undefined, off), true);
  assert.equal(shouldWriteEntitlement({ pro: true, source: 'play_store' }, { pro: false, source: 'stripe' }), false);
});

test('a store that grants Pro always writes', () => {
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
