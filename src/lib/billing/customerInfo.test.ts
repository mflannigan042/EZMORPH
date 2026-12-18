import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  entitlementFromCustomerInfo,
  managementUrl,
  planFromProductId,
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
              productIdentifier: 'ezmorph_monthly:monthly',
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

test('no active entitlement means no Pro', () => {
  assert.equal(entitlementFromCustomerInfo(info(null)).pro, false);
  assert.equal(entitlementFromCustomerInfo(null).pro, false);
  assert.equal(entitlementFromCustomerInfo(undefined).pro, false);
});

test('only the pro entitlement counts', () => {
  assert.equal(entitlementFromCustomerInfo(info({}, 'other')).pro, false);
  assert.equal(entitlementFromCustomerInfo(info({ productIdentifier: 'whatever' })).pro, true);
});

test('an active monthly plan renews at its end date', () => {
  const e = entitlementFromCustomerInfo(info({}));
  assert.deepEqual(e, {
    pro: true,
    plan: 'monthly',
    status: 'active',
    source: 'play_store',
    renewsAt: END,
    endsAt: null,
    trialEndsAt: null,
  });
});

test('a free trial reports when it ends', () => {
  const e = entitlementFromCustomerInfo(info({ periodType: 'TRIAL' }));
  assert.equal(e.status, 'trialing');
  assert.equal(e.trialEndsAt, END);
  assert.equal(e.renewsAt, END);
});

test('a plan that will not renew shows an end date instead of a renewal', () => {
  const e = entitlementFromCustomerInfo(info({ willRenew: false, productIdentifier: 'ezmorph_yearly:yearly' }));
  assert.equal(e.plan, 'yearly');
  assert.equal(e.endsAt, END);
  assert.equal(e.renewsAt, null);
});

test('a billing issue reads as past_due and keeps access', () => {
  const e = entitlementFromCustomerInfo(info({ billingIssueDetectedAtMillis: 1 }));
  assert.equal(e.pro, true);
  assert.equal(e.status, 'past_due');
});

test('Lifetime has no expiry date', () => {
  const e = entitlementFromCustomerInfo(info({ expirationDateMillis: null, productIdentifier: 'ezmorph_lifetime' }));
  assert.equal(e.plan, 'lifetime');
  assert.equal(e.status, 'lifetime');
  assert.equal(e.renewsAt, null);
  assert.equal(e.endsAt, null);
});

test('an App Store purchase is labelled app_store, everything else play_store', () => {
  assert.equal(entitlementFromCustomerInfo(info({ store: 'APP_STORE' })).source, 'app_store');
  assert.equal(entitlementFromCustomerInfo(info({ store: 'PROMOTIONAL' })).source, 'play_store');
});

test('plans are read from the start of the product ID', () => {
  assert.equal(planFromProductId('ezmorph_monthly'), 'monthly');
  assert.equal(planFromProductId('EZMORPH_YEARLY:yearly-base'), 'yearly');
  assert.equal(planFromProductId('nope'), null);
  assert.equal(planFromProductId(undefined), null);
});

test('the manage link is RevenueCat’s, or the Play subscriptions page for this app', () => {
  assert.equal(managementUrl({ managementURL: 'https://example.test/x' }), 'https://example.test/x');
  assert.match(managementUrl(null), /^https:\/\/play\.google\.com\/store\/account\/subscriptions\?package=com\.ezmorph\.app$/);
  assert.equal(managementUrl({ managementURL: null }, 'ios'), 'https://apps.apple.com/account/subscriptions');
});
