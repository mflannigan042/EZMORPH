import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PLAN_IDS, TIERS, formatPrice, isPlanId, priceOf, tierFor } from './plans.ts';

test('the four plans and their monthly prices', () => {
  assert.deepEqual(
    (['free', 'pro', 'ultimate', 'max'] as const).map((id) => [TIERS[id].name, priceOf(id)]),
    [
      ['Free', '$0'],
      ['Pro', '$39.99'],
      ['Ultimate', '$59'],
      ['Max', '$259'],
    ],
  );
});

test('AI edits at once: none on Free, 2, 4 and 8 on the paid plans', () => {
  assert.deepEqual(
    (['free', 'pro', 'ultimate', 'max'] as const).map((id) => TIERS[id].concurrentEdits),
    [0, 2, 4, 8],
  );
});

test('the monthly AI allowance grows with each paid plan and is zero on Free', () => {
  assert.equal(TIERS.free.aiEditsPerMonth, 0);
  assert.ok(TIERS.pro.aiEditsPerMonth < TIERS.ultimate.aiEditsPerMonth);
  assert.ok(TIERS.ultimate.aiEditsPerMonth < TIERS.max.aiEditsPerMonth);
});

test('the numbers in the perks match the limits', () => {
  for (const id of PLAN_IDS) {
    const text = TIERS[id].perks.join(' ');
    assert.match(text, new RegExp(`${TIERS[id].aiEditsPerMonth} AI edits a month`), id);
    assert.match(text, new RegExp(`${TIERS[id].concurrentEdits} AI edits at the same time`), id);
  }
});

test('no paid plan says it has everything in Free, and each names what it adds', () => {
  for (const id of PLAN_IDS) assert.ok(!TIERS[id].perks.includes('Everything in Free'), id);
  assert.match(TIERS.pro.perks[0], /AI Expand/);
});

test('prices drop the cents only when they are whole dollars', () => {
  assert.equal(formatPrice(3999), '$39.99');
  assert.equal(formatPrice(5900), '$59');
  assert.equal(formatPrice(0), '$0');
});

test('there is no yearly, lifetime or trial plan', () => {
  assert.deepEqual([...PLAN_IDS], ['pro', 'ultimate', 'max']);
  for (const old of ['monthly', 'yearly', 'lifetime', 'free', '', null, undefined]) assert.equal(isPlanId(old), false);
});

test('the tier follows the entitlement; a paid person with an unknown plan counts as Pro', () => {
  assert.equal(tierFor({ pro: false, plan: null }).id, 'free');
  assert.equal(tierFor({ pro: false, plan: 'max' }).id, 'free');
  assert.equal(tierFor({ pro: true, plan: 'ultimate' }).id, 'ultimate');
  assert.equal(tierFor({ pro: true, plan: null }).id, 'pro');
  assert.equal(tierFor({ pro: true, plan: 'yearly' }).id, 'pro');
});
