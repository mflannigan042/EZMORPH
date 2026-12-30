import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  changeKind,
  currentProductId,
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
  for (const plan of ['pro', 'max'] as const) {
    const e = entitlementFromCustomerInfo(info({}, plan));
    assert.equal(e.pro, true);
    assert.equal(e.plan, plan);
  }
});

test('Max also unlocks the lower entitlement, and the highest one wins', () => {
  const held = info({}, 'max').entitlements.active.max!;
  const all: CustomerInfoLike = { managementURL: null, entitlements: { active: { pro: held, max: held } } };
  assert.equal(entitlementFromCustomerInfo(all).plan, 'max');
  // An old test purchase of Ultimate holds an entitlement we no longer read, next to `pro`.
  assert.equal(entitlementFromCustomerInfo({ ...all, entitlements: { active: { pro: held, ultimate: held } } }).plan, 'pro');
});

test('an active plan renews at its end date', () => {
  const e = entitlementFromCustomerInfo(info({}));
  assert.deepEqual(e, { pro: true, plan: 'pro', period: 'monthly', status: 'active', source: 'play_store', renewsAt: END, endsAt: null });
});

test('there is no trial: a store trial period reads as a normal active plan', () => {
  const e = entitlementFromCustomerInfo(info({ periodType: 'TRIAL' }));
  assert.equal(e.status, 'active');
  assert.equal('trialEndsAt' in e, false);
});

test('a plan that will not renew shows an end date instead of a renewal', () => {
  const e = entitlementFromCustomerInfo(info({ willRenew: false }, 'max'));
  assert.equal(e.plan, 'max');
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

test('changing plan: up is an upgrade, down is a downgrade, the same plan is neither', () => {
  assert.equal(changeKind('pro', 'max'), 'upgrade');
  assert.equal(changeKind('max', 'pro'), 'downgrade');
  assert.equal(changeKind('max', 'max'), 'same');
});

test('the subscription to replace is the plan the user holds, without the base plan id', () => {
  assert.equal(currentProductId(info({ productIdentifier: 'ezmorph_pro_monthly:monthly' })), 'ezmorph_pro_monthly');
  assert.equal(currentProductId(info({ productIdentifier: 'ezmorph_pro_monthly' })), 'ezmorph_pro_monthly');
  // Max's product is attached to both entitlements: the highest one wins, as it does for the plan.
  const both: CustomerInfoLike = {
    managementURL: null,
    entitlements: {
      active: {
        pro: { ...info({}).entitlements.active.pro!, productIdentifier: 'ezmorph_max_monthly:monthly' },
        max: { ...info({}).entitlements.active.pro!, productIdentifier: 'ezmorph_max_monthly:monthly' },
      },
    },
  };
  assert.equal(currentProductId(both), 'ezmorph_max_monthly');
  assert.equal(currentProductId(info(null)), null);
  assert.equal(currentProductId(null), null);
});

test('a yearly product reads as yearly, whatever the store appends to its name', () => {
  const of = (productIdentifier: string) => entitlementFromCustomerInfo(info({ productIdentifier })).period;
  assert.equal(of('ezmorph_pro_yearly:yearly'), 'yearly');
  assert.equal(of('ezmorph_max_yearly'), 'yearly');
  assert.equal(of('ezmorph_pro_monthly:monthly'), 'monthly');
  assert.equal(entitlementFromCustomerInfo(info({ expirationDateMillis: null })).period, null);
});
