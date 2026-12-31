import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isPlanConsentVersion, isSignUpVersion } from '../../functions/src/saleRules.ts';
import { SELLER_ADDRESS as SERVER_ADDRESS, SELLER_NAME, SUPPORT_EMAIL as SERVER_EMAIL } from '../../functions/src/seller.ts';
import { PLAN_CONSENT_VERSION, SIGN_UP_VERSION, TICK_LASTS_MS, signUpText, tickCounts } from './agreements.ts';
import { OWNER_NAME, SELLER_ADDRESS, SUPPORT_EMAIL } from './legal.ts';

test('the sign-up box says exactly this; new words need a new version', () => {
  assert.equal(SIGN_UP_VERSION, '2026-12-31');
  assert.equal(signUpText, 'I am 18 or older, and I agree to the Terms of Service. I have read the Privacy Policy.');
});

test('the server accepts the versions the app sends, and nothing else', () => {
  assert.ok(isSignUpVersion(SIGN_UP_VERSION));
  assert.ok(isPlanConsentVersion(PLAN_CONSENT_VERSION));
  for (const bad of [undefined, null, '', true, '2020-01-01']) {
    assert.equal(isSignUpVersion(bad), false);
    assert.equal(isPlanConsentVersion(bad), false);
  }
});

test('the app and the emails name the same seller', () => {
  assert.deepEqual([SELLER_NAME, SERVER_ADDRESS, SERVER_EMAIL], [OWNER_NAME, SELLER_ADDRESS, SUPPORT_EMAIL]);
});

test('a tick waits a day for the sign-in, and only for the same words', () => {
  const now = 1_800_000_000_000;
  assert.ok(tickCounts(`${SIGN_UP_VERSION}@${now - 1000}`, now));
  assert.equal(tickCounts(`${SIGN_UP_VERSION}@${now - TICK_LASTS_MS - 1}`, now), false);
  assert.equal(tickCounts(`2020-01-01@${now}`, now), false);
  for (const bad of [null, '', SIGN_UP_VERSION, `${SIGN_UP_VERSION}@`, `${SIGN_UP_VERSION}@${now + 1000}`]) assert.equal(tickCounts(bad, now), false);
});
