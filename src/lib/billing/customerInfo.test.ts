import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  entitlementFromCustomerInfo,
  managementUrl,
  type CustomerInfoLike,
  type EntitlementInfoLike,
} from './customerInfo.ts';

const END = Date.parse('2027-01-18T00:00:00Z');

function info(over: Partial<EntitlementInfoLike> | null, key = 'pro'): CustomerInfoLike {
  return {
    managementURL: null,
    entitlements: {
      active: over
        ? {
            [key]: {
              productIdentifier: 'ezmorph_pro_monthly:monthly',
              periodType: 'NORMAL',
              willRenew: true,
              store: 'PLAY_STORE',
              expirationDateMillis: END,
              billingIssueDetectedAtMillis: null,
              ...over,
            },
          }
        : {},
    },
  };
}

test('no active entitlement means no plan', () => {
  assert.equal(entitlementFromCustomerInfo(info(null)).pro, false);
  assert.equal(entitlementFromCustomerInfo(null).pro, false);
  assert.equal(entitlementFromCustomerInfo(undefined).pro, false);
});

test('only the plan entitlements count, whatever the product is called', () => {
  assert.equal(entitlementFromCustomerInfo(info({}, 'other')).pro, false);
  assert.equal(entitlementFromCustomerInfo(info({ productIdentifier: 'whatever' })).pro, true);
});

test('each plan reads back as itself', () => {
  for (const plan of ['pro', 'ultimate', 'max'] as const) {
    const e = entitlementFromCustomerInfo(info({}, plan));
    assert.equal(e.pro, true);
    assert.equal(e.plan, plan);
  }
});

test('Max also unlocks the lower entitlements, and the highest one wins', () => {
  const held = info({}, 'max').entitlements.active.max!;
  const all: CustomerInfoLike = { managementURL: null, entitlements: { active: { pro: held, ultimate: held, max: held } } };
  assert.equal(entitlementFromCustomerInfo(all).plan, 'max');
  assert.equal(entitlementFromCustomerInfo({ ...all, entitlements: { active: { pro: held, ultimate: held } } }).plan, 'ultimate');
});

test('an active plan renews at its end date', () => {
  const e = entitlementFromCustomerInfo(info({}));
  assert.deepEqual(e, { pro: true, plan: 'pro', status: 'active', source: 'play_store', renewsAt: END, endsAt: null });
});

test('there is no trial: a store trial period reads as a normal active plan', () => {
  const e = entitlementFromCustomerInfo(info({ periodType: 'TRIAL' }));
  assert.equal(e.status, 'active');
  assert.equal('trialEndsAt' in e, false);
});

test('a plan that will not renew shows an end date instead of a renewal', () => {
  const e = entitlementFromCustomerInfo(info({ willRenew: false }, 'ultimate'));
  assert.equal(e.plan, 'ultimate');
  assert.equal(e.endsAt, END);
  assert.equal(e.renewsAt, null);
});

test('a billing issue reads as past_due and keeps access', () => {
  const e = entitlementFromCustomerInfo(info({ billingIssueDetectedAtMillis: 1 }));
  assert.equal(e.pro, true);
  assert.equal(e.status, 'past_due');
});

test('an entitlement with no expiry date (a promotional grant) is active with no dates', () => {
  const e = entitlementFromCustomerInfo(info({ expirationDateMillis: null }));
  assert.equal(e.plan, 'pro');
  assert.equal(e.status, 'active');
  assert.equal(e.renewsAt, null);
  assert.equal(e.endsAt, null);
});

test('an App Store purchase is labelled app_store, everything else play_store', () => {
  assert.equal(entitlementFromCustomerInfo(info({ store: 'APP_STORE' })).source, 'app_store');
  assert.equal(entitlementFromCustomerInfo(info({ store: 'PROMOTIONAL' })).source, 'play_store');
});

test('the manage link is RevenueCat’s, or the Play subscriptions page for this app', () => {
  assert.equal(managementUrl({ managementURL: 'https://example.test/x' }), 'https://example.test/x');
  assert.match(managementUrl(null), /^https:\/\/play\.google\.com\/store\/account\/subscriptions\?package=com\.ezmorph\.app$/);
  assert.equal(managementUrl({ managementURL: null }, 'ios'), 'https://apps.apple.com/account/subscriptions');
});
