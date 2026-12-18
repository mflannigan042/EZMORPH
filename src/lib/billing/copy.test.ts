import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, addYears, firstCharge, formatDate, manageNote, PERKS, termsFor } from './copy.ts';
import { NO_ENTITLEMENT, type Entitlement } from './types.ts';

const DEC_18 = new Date(2026, 11, 18, 15, 30);
const PLANS = ['monthly', 'yearly', 'lifetime'] as const;

test('dates read like “December 21, 2026”', () => {
  assert.equal(formatDate(new Date(2026, 11, 21)), 'December 21, 2026');
});

test('the trial’s first charge is three calendar days away, across a month and a year', () => {
  assert.equal(formatDate(addDays(DEC_18, 3)), 'December 21, 2026');
  assert.equal(formatDate(addDays(new Date(2026, 11, 30), 3)), 'January 2, 2027');
  assert.equal(formatDate(addDays(new Date(2026, 1, 27), 3)), 'March 2, 2026');
});

test('adding a year keeps the day', () => {
  assert.equal(formatDate(addYears(DEC_18, 1)), 'December 18, 2027');
});

test('Monthly names the trial, the price and the date of the first charge', () => {
  const { headline, detail } = firstCharge('monthly', DEC_18);
  assert.match(headline, /\$0 today/);
  assert.match(headline, /\$9\.99 on December 21, 2026/);
  assert.match(detail, /Cancel before December 21, 2026 and you won’t be charged/);
  assert.match(detail, /first-time subscribers/);
});

test('Yearly and Lifetime are charged today, and say so with the date', () => {
  assert.equal(firstCharge('yearly', DEC_18).headline, '$80 charged today, December 18, 2026.');
  assert.match(firstCharge('yearly', DEC_18).detail, /Renews on December 18, 2027/);
  assert.equal(firstCharge('lifetime', DEC_18).headline, '$150 charged today, December 18, 2026.');
  assert.match(firstCharge('lifetime', DEC_18).detail, /No renewals/);
});

test('the perks do not promise an iPhone app in release 1', () => {
  const text = PERKS.join(' ');
  assert.doesNotMatch(text, /iPhone|iOS|App Store/i);
  assert.match(text, /Android and the web/);
});

test('Android terms name Google Play, never the App Store', () => {
  for (const plan of PLANS) {
    const text = termsFor(plan, 'android');
    assert.match(text, /Google Play/, plan);
    assert.doesNotMatch(text, /App Store|Apple|iPhone/i, plan);
  }
  assert.match(termsFor('monthly', 'android'), /Cancel before the trial ends and you won’t be charged/);
});

test('iPhone terms (release 2) name Apple, never Google Play', () => {
  for (const plan of PLANS) {
    const text = termsFor(plan, 'ios');
    assert.match(text, /Apple/, plan);
    assert.doesNotMatch(text, /Google/i, plan);
  }
});

test('web terms name Stripe and tax, not a phone store', () => {
  for (const plan of PLANS) {
    const text = termsFor(plan, 'web');
    assert.match(text, /Stripe/, plan);
    assert.doesNotMatch(text, /Google Play|App Store/i, plan);
  }
});

const pro = (source: Entitlement['source'], plan: Entitlement['plan'] = 'monthly'): Entitlement => ({
  ...NO_ENTITLEMENT,
  pro: true,
  plan,
  source,
});

test('a plan bought elsewhere says where to cancel it', () => {
  assert.match(manageNote(pro('play_store'), 'web') ?? '', /Google Play/);
  assert.match(manageNote(pro('stripe'), 'android') ?? '', /ezmorph\.app/);
});

test('no note when the plan is managed where the user is, is Lifetime, or does not exist', () => {
  assert.equal(manageNote(pro('stripe'), 'web'), null);
  assert.equal(manageNote(pro('play_store'), 'android'), null);
  assert.equal(manageNote(pro('stripe', 'lifetime'), 'android'), null);
  assert.equal(manageNote(NO_ENTITLEMENT, 'android'), null);
});
