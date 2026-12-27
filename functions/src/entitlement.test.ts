import assert from 'node:assert/strict';
import { test } from 'node:test';
import type Stripe from 'stripe';

import { entitlementFrom } from './entitlement.js';

/** Builds just the Subscription fields entitlementFrom reads. */
function sub(over: {
  id?: string;
  status: Stripe.Subscription.Status;
  key?: string;
  created?: number;
  periodEnd?: number;
  cancelAt?: number | null;
  cancelAtPeriodEnd?: boolean;
  livemode?: boolean;
}): Stripe.Subscription {
  return {
    id: over.id ?? 'sub_1',
    status: over.status,
    livemode: over.livemode ?? true,
    created: over.created ?? 1,
    cancel_at: over.cancelAt ?? null,
    cancel_at_period_end: over.cancelAtPeriodEnd ?? false,
    items: { data: [{ price: { lookup_key: over.key ?? 'ezmorph_pro_monthly' }, current_period_end: over.periodEnd ?? 2000 }] },
  } as unknown as Stripe.Subscription;
}

test('no subscriptions means no plan', () => {
  const e = entitlementFrom([]);
  assert.equal(e.pro, false);
  assert.equal(e.plan, null);
});

test('an active subscription gives its plan and renews at period end', () => {
  for (const plan of ['pro', 'ultimate', 'max'] as const) {
    const e = entitlementFrom([sub({ status: 'active', key: `ezmorph_${plan}_monthly`, periodEnd: 2000 })]);
    assert.equal(e.pro, true);
    assert.equal(e.plan, plan);
    assert.equal(e.renewsAt, 2_000_000);
    assert.equal(e.endsAt, null);
  }
});

test('there is no free trial: a trialing subscription gives no access', () => {
  assert.equal(entitlementFrom([sub({ status: 'trialing' })]).pro, false);
});

test('past_due keeps access while Stripe retries the card', () => {
  assert.equal(entitlementFrom([sub({ status: 'past_due' })]).pro, true);
});

for (const status of ['canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused'] as const) {
  test(`a ${status} subscription gives no plan`, () => {
    assert.equal(entitlementFrom([sub({ status })]).pro, false);
  });
}

test('cancel at period end shows an end date instead of a renewal', () => {
  const e = entitlementFrom([sub({ status: 'active', periodEnd: 3000, cancelAtPeriodEnd: true })]);
  assert.equal(e.pro, true);
  assert.equal(e.endsAt, 3_000_000);
  assert.equal(e.renewsAt, null);
});

test('active wins over past_due, then the higher plan, then the newest', () => {
  const late = sub({ id: 'sub_late', status: 'past_due', key: 'ezmorph_max_monthly', created: 9 });
  const pro = sub({ id: 'sub_pro', status: 'active', key: 'ezmorph_pro_monthly', created: 8 });
  const ultimate = sub({ id: 'sub_ult', status: 'active', key: 'ezmorph_ultimate_monthly', created: 1 });
  assert.equal(entitlementFrom([late, pro, ultimate]).subscriptionId, 'sub_ult');
  assert.equal(entitlementFrom([late, pro, ultimate]).plan, 'ultimate');
  const proNew = sub({ id: 'sub_pro2', status: 'active', key: 'ezmorph_pro_monthly', created: 12 });
  assert.equal(entitlementFrom([pro, proNew]).subscriptionId, 'sub_pro2');
});

test('an old or unknown price still gives access but no plan name (the AI limits fall back to Pro)', () => {
  for (const key of ['something_else', 'ezmorph_yearly', 'ezmorph_lifetime']) {
    const e = entitlementFrom([sub({ status: 'active', key })]);
    assert.equal(e.pro, true);
    assert.equal(e.plan, null);
  }
});

test('a subscription bought in Stripe test mode is marked as not live', () => {
  assert.equal(entitlementFrom([sub({ status: 'active' })]).live, true);
  const test = entitlementFrom([sub({ status: 'active', livemode: false })]);
  assert.equal(test.pro, true);
  assert.equal(test.live, false);
  assert.equal(entitlementFrom([]).live, false);
});
