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
  trialEnd?: number | null;
}): Stripe.Subscription {
  return {
    id: over.id ?? 'sub_1',
    status: over.status,
    created: over.created ?? 1,
    cancel_at: over.cancelAt ?? null,
    cancel_at_period_end: over.cancelAtPeriodEnd ?? false,
    trial_end: over.trialEnd ?? null,
    items: { data: [{ price: { lookup_key: over.key ?? 'ezmorph_monthly' }, current_period_end: over.periodEnd ?? 2000 }] },
  } as unknown as Stripe.Subscription;
}

test('no subscriptions means no Pro', () => {
  const e = entitlementFrom([], false);
  assert.equal(e.pro, false);
  assert.equal(e.plan, null);
});

test('an active monthly subscription gives Pro and renews at period end', () => {
  const e = entitlementFrom([sub({ status: 'active', periodEnd: 2000 })], false);
  assert.equal(e.pro, true);
  assert.equal(e.plan, 'monthly');
  assert.equal(e.renewsAt, 2_000_000);
  assert.equal(e.endsAt, null);
});

test('a trial gives Pro and reports when the trial ends', () => {
  const e = entitlementFrom([sub({ status: 'trialing', trialEnd: 500 })], false);
  assert.equal(e.pro, true);
  assert.equal(e.trialEndsAt, 500_000);
});

test('past_due keeps access while Stripe retries the card', () => {
  assert.equal(entitlementFrom([sub({ status: 'past_due' })], false).pro, true);
});

for (const status of ['canceled', 'unpaid', 'incomplete', 'incomplete_expired', 'paused'] as const) {
  test(`a ${status} subscription gives no Pro`, () => {
    assert.equal(entitlementFrom([sub({ status })], false).pro, false);
  });
}

test('cancel at period end shows an end date instead of a renewal', () => {
  const e = entitlementFrom([sub({ status: 'active', periodEnd: 3000, cancelAtPeriodEnd: true })], false);
  assert.equal(e.pro, true);
  assert.equal(e.endsAt, 3_000_000);
  assert.equal(e.renewsAt, null);
});

test('active wins over an older trial, and the newest wins among equals', () => {
  const trial = sub({ id: 'sub_trial', status: 'trialing', created: 9 });
  const old = sub({ id: 'sub_old', status: 'active', key: 'ezmorph_monthly', created: 1 });
  const newer = sub({ id: 'sub_new', status: 'active', key: 'ezmorph_yearly', created: 5 });
  const e = entitlementFrom([trial, old, newer], false);
  assert.equal(e.subscriptionId, 'sub_new');
  assert.equal(e.plan, 'yearly');
});

test('an unknown price still gives Pro but no plan name', () => {
  const e = entitlementFrom([sub({ status: 'active', key: 'something_else' })], false);
  assert.equal(e.pro, true);
  assert.equal(e.plan, null);
});

test('Lifetime gives Pro with no renewal, even with no subscription', () => {
  const e = entitlementFrom([], true);
  assert.deepEqual(
    { pro: e.pro, plan: e.plan, renewsAt: e.renewsAt, endsAt: e.endsAt },
    { pro: true, plan: 'lifetime', renewsAt: null, endsAt: null },
  );
});
