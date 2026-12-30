import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PLAN_IDS, TIERS, choiceId, formatPrice, isPlanId, parseChoice, priceOf, tierFor, yearlyPerMonth, yearlySaving } from './plans.ts';

test('the three plans and their prices', () => {
  assert.deepEqual(
    (['free', 'pro', 'max'] as const).map((id) => [TIERS[id].name, priceOf(id), priceOf(id, 'yearly')]),
    [
      ['Free', '$0', '$0'],
      ['Pro', '$12.99', '$79.99'],
      ['Max', '$29.99', '$199.99'],
    ],
  );
});

test('a year costs less than twelve months, and the saving is never rounded up', () => {
  assert.deepEqual(PLAN_IDS.map(yearlySaving), [48, 44]);
  assert.deepEqual(PLAN_IDS.map(yearlyPerMonth), ['$6.67', '$16.67']);
  for (const id of PLAN_IDS) {
    const { monthly, yearly } = TIERS[id].priceCents;
    assert.ok(yearly <= 12 * monthly * (1 - yearlySaving(id) / 100), id);
  }
});

test('the monthly AI allowance grows with each paid plan and is zero on Free', () => {
  assert.deepEqual(
    (['free', 'pro', 'max'] as const).map((id) => TIERS[id].aiEditsPerMonth),
    [0, 75, 200],
  );
});

test('a batch holds 10 photos on Free and 50 on a paid plan', () => {
  assert.deepEqual(
    (['free', 'pro', 'max'] as const).map((id) => TIERS[id].batchPhotos),
    [10, 50, 50],
  );
});

test('the numbers in the perks match the limits', () => {
  for (const id of PLAN_IDS) assert.match(TIERS[id].perks.join(' '), new RegExp(`${TIERS[id].aiEditsPerMonth} AI edits a month`), id);
  assert.match(TIERS.free.perks.join(' '), new RegExp(`up to ${TIERS.free.batchPhotos} photos`));
  assert.match(TIERS.pro.perks.join(' '), new RegExp(`up to ${TIERS.pro.batchPhotos} photos`));
});

test('no plan promises edits at the same time or anything unlimited', () => {
  // The editor runs one AI edit at a time, so running several at once is not something to sell.
  for (const { id, tagline, perks } of Object.values(TIERS)) {
    assert.doesNotMatch([tagline, ...perks].join(' '), /same time|at a time|unlimited/i, id);
    assert.ok(!perks.includes('Everything in Free'), id);
  }
});

test('prices drop the cents only when they are whole dollars', () => {
  assert.equal(formatPrice(3999), '$39.99');
  assert.equal(formatPrice(5900), '$59');
  assert.equal(formatPrice(0), '$0');
});

test('only Pro and Max are sold', () => {
  assert.deepEqual([...PLAN_IDS], ['pro', 'max']);
  for (const old of ['ultimate', 'monthly', 'yearly', 'lifetime', 'free', '', null, undefined]) assert.equal(isPlanId(old), false);
});

test('a choice of plan and period survives being saved as one word', () => {
  for (const plan of PLAN_IDS)
    for (const period of ['monthly', 'yearly'] as const) assert.deepEqual(parseChoice(choiceId({ plan, period })), { plan, period });
  assert.equal(choiceId({ plan: 'pro', period: 'monthly' }), 'pro');
  assert.equal(choiceId({ plan: 'max', period: 'yearly' }), 'max_yearly');
  for (const bad of ['ultimate', 'pro_weekly', '', null]) assert.equal(parseChoice(bad), null);
});

test('the tier follows the entitlement; a paid person with an unknown plan counts as Pro', () => {
  assert.equal(tierFor({ pro: false, plan: null }).id, 'free');
  assert.equal(tierFor({ pro: false, plan: 'max' }).id, 'free');
  assert.equal(tierFor({ pro: true, plan: 'max' }).id, 'max');
  assert.equal(tierFor({ pro: true, plan: null }).id, 'pro');
  assert.equal(tierFor({ pro: true, plan: 'ultimate' }).id, 'pro');
});
