import assert from 'node:assert/strict';
import { test } from 'node:test';
import type Stripe from 'stripe';

import { entitlementFrom } from './entitlement.js';
import { PRICES, priceProblem } from './plans.js';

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
  metadata?: Record<string, string>;
}): Stripe.Subscription {
  return {
    id: over.id ?? 'sub_1',
    status: over.status,
    livemode: over.livemode ?? true,
    metadata: over.metadata ?? {},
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
  for (const plan of ['pro', 'max'] as const) {
    for (const period of ['monthly', 'yearly'] as const) {
      const e = entitlementFrom([sub({ status: 'active', key: `ezmorph_${plan}_${period}`, periodEnd: 2000 })]);
      assert.equal(e.pro, true);
      assert.equal(e.plan, plan);
      assert.equal(e.period, period);
      assert.equal(e.renewsAt, 2_000_000);
      assert.equal(e.endsAt, null);
    }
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
  const max = sub({ id: 'sub_max', status: 'active', key: 'ezmorph_max_yearly', created: 1 });
  assert.equal(entitlementFrom([late, pro, max]).subscriptionId, 'sub_max');
  assert.equal(entitlementFrom([late, pro, max]).plan, 'max');
  const proNew = sub({ id: 'sub_pro2', status: 'active', key: 'ezmorph_pro_monthly', created: 12 });
  assert.equal(entitlementFrom([pro, proNew]).subscriptionId, 'sub_pro2');
});

test('an old or unknown price still gives access but no plan name (the AI limits fall back to Pro)', () => {
  for (const key of ['something_else', 'ezmorph_ultimate_monthly', 'ezmorph_yearly', 'ezmorph_lifetime']) {
    const e = entitlementFrom([sub({ status: 'active', key })]);
    assert.equal(e.pro, true);
    assert.equal(e.plan, null);
    assert.equal(e.period, null);
  }
});

test('a subscription bought in Stripe test mode is marked as not live', () => {
  assert.equal(entitlementFrom([sub({ status: 'active' })]).live, true);
  const test = entitlementFrom([sub({ status: 'active', livemode: false })]);
  assert.equal(test.pro, true);
  assert.equal(test.live, false);
  assert.equal(entitlementFrom([]).live, false);
});

test('a Stripe price is only sold when it costs what the app shows', () => {
  const price = (unit_amount: number, interval = 'month', currency = 'usd', interval_count = 1) => ({ currency, unit_amount, recurring: { interval, interval_count } });
  assert.equal(priceProblem(price(1299), 'pro', 'monthly'), null);
  assert.equal(priceProblem(price(PRICES.max.yearly.cents, 'year'), 'max', 'yearly'), null);
  assert.match(priceProblem(price(3999), 'pro', 'monthly') ?? '', /costs 3999/, 'the old price is still in Stripe');
  assert.match(priceProblem(price(1299, 'month', 'eur'), 'pro', 'monthly') ?? '', /eur/);
  assert.match(priceProblem(price(7999), 'pro', 'yearly') ?? '', /every year/);
  assert.match(priceProblem(price(1299, 'month', 'usd', 3), 'pro', 'monthly') ?? '', /every month/);
  assert.match(priceProblem({ ...price(1299), recurring: null }, 'pro', 'monthly') ?? '', /every month/);
});

test('a sale refused for its country gives no plan, even while Stripe still calls it active, and says why', () => {
  for (const status of ['active', 'canceled'] as const) {
    const e = entitlementFrom([sub({ status, metadata: { refused: 'refused_country' } })]);
    assert.equal(e.pro, false);
    assert.equal(e.status, 'refused_country');
  }
});

test('a later purchase replaces a refused one', () => {
  const refused = sub({ id: 'old', status: 'canceled', created: 1, metadata: { refused: 'refused_country' } });
  assert.equal(entitlementFrom([refused, sub({ id: 'new', status: 'active', created: 2 })]).pro, true);
  assert.equal(entitlementFrom([refused, sub({ id: 'new', status: 'incomplete', created: 2 })]).status, null);
});
