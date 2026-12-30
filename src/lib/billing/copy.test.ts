import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addMonths, AVAILABLE_ON, changeDone, changeNote, firstCharge, formatDate, manageNote, termsFor } from './copy.ts';
import { NO_ENTITLEMENT, type Entitlement } from './types.ts';

const DEC_18 = new Date(2026, 11, 18, 15, 30);
const PLANS = ['pro', 'max'] as const;
const month = (plan: (typeof PLANS)[number]) => ({ plan, period: 'monthly' }) as const;
const year = (plan: (typeof PLANS)[number]) => ({ plan, period: 'yearly' }) as const;

test('dates read like “December 21, 2026”', () => {
  assert.equal(formatDate(new Date(2026, 11, 21)), 'December 21, 2026');
});

test('adding a month keeps the day, across a year, and stops at the end of a short month', () => {
  assert.equal(formatDate(addMonths(DEC_18, 1)), 'January 18, 2027');
  assert.equal(formatDate(addMonths(new Date(2027, 0, 31), 1)), 'February 28, 2027');
  assert.equal(formatDate(addMonths(new Date(2028, 0, 31), 1)), 'February 29, 2028');
  assert.equal(formatDate(addMonths(new Date(2026, 7, 31), 1)), 'September 30, 2026');
});

test('every plan is charged today, and the headline says the price and the date', () => {
  assert.equal(firstCharge(month('pro'), DEC_18).headline, '$12.99 charged today, December 18, 2026.');
  assert.equal(firstCharge(year('pro'), DEC_18).headline, '$79.99 charged today, December 18, 2026.');
  assert.equal(firstCharge(month('max'), DEC_18).headline, '$29.99 charged today, December 18, 2026.');
});

test('the detail says when it renews, and never promises a trial', () => {
  for (const plan of PLANS) {
    const { headline, detail } = firstCharge(month(plan), DEC_18);
    assert.match(detail, /renews on January 18, 2027, and every month after, until you cancel/);
    assert.match(firstCharge(year(plan), DEC_18).detail, /renews on December 18, 2027, and every year after, until you cancel/);
    assert.doesNotMatch(`${headline} ${detail}`, /trial|free for|\$0 today/i);
  }
});

test('the availability line does not promise an iPhone app in release 1', () => {
  assert.doesNotMatch(AVAILABLE_ON, /iPhone|iOS|App Store/i);
  assert.match(AVAILABLE_ON, /Android and the web/);
});

test('Android terms name Google Play, never the App Store', () => {
  for (const plan of PLANS) {
    const text = termsFor(month(plan), 'android');
    assert.match(text, /Google Play/, plan);
    assert.doesNotMatch(text, /App Store|Apple|iPhone/i, plan);
  }
});

test('iPhone terms (release 2) name Apple, never Google Play', () => {
  for (const plan of PLANS) {
    const text = termsFor(month(plan), 'ios');
    assert.match(text, /Apple/, plan);
    assert.doesNotMatch(text, /Google/i, plan);
  }
});

test('web terms name Stripe and tax, not a phone store', () => {
  for (const plan of PLANS) {
    const text = termsFor(month(plan), 'web');
    assert.match(text, /Stripe/, plan);
    assert.match(text, /tax/, plan);
    assert.doesNotMatch(text, /Google Play|App Store/i, plan);
  }
});

test('the terms state each plan’s own price and no trial', () => {
  assert.match(termsFor(month('pro'), 'web'), /^\$12\.99 per month/);
  assert.match(termsFor(year('max'), 'android'), /^\$199\.99 per year/);
  assert.match(termsFor(month('max'), 'ios'), /^\$29\.99 per month/);
  for (const platform of ['web', 'android', 'ios'] as const) assert.match(termsFor(year('pro'), platform), /No free trial/);
});

const paid = (source: Entitlement['source'], plan: Entitlement['plan'] = 'pro'): Entitlement => ({
  ...NO_ENTITLEMENT,
  pro: true,
  plan,
  source,
});

test('a plan bought elsewhere says where to cancel or change it', () => {
  assert.match(manageNote(paid('play_store'), 'web') ?? '', /Google Play/);
  assert.match(manageNote(paid('stripe'), 'android') ?? '', /ezmorph\.app/);
});

test('no note when the plan is managed where the user is, or the user is on Free', () => {
  assert.equal(manageNote(paid('stripe'), 'web'), null);
  assert.equal(manageNote(paid('play_store'), 'android'), null);
  assert.equal(manageNote(NO_ENTITLEMENT, 'android'), null);
});

test('an upgrade says the difference is charged now and the renewal date stays', () => {
  const note = changeNote('pro', 'max', 'monthly', new Date(2027, 0, 18).getTime());
  assert.match(note, /Pay the difference/);
  assert.match(note, /Max renews on January 18, 2027 at \$29\.99/);
});

test('a downgrade waits for the paid month and keeps the current plan until then', () => {
  const note = changeNote('max', 'pro', 'monthly', new Date(2027, 0, 18).getTime());
  assert.match(note, /Starts on January 18, 2027/);
  assert.match(note, /keep Max until then/);
  assert.doesNotMatch(note, /Pay the difference/);
});

test('a yearly plan talks about the year, not the month', () => {
  assert.match(changeNote('pro', 'max', 'yearly', null), /rest of this year now.*\$199\.99/);
  assert.match(changeNote('max', 'pro', 'yearly', null), /current year ends/);
});

test('without a renewal date the change notes still read', () => {
  assert.match(changeNote('pro', 'max', 'yearly', null), /your next renewal/);
  assert.match(changeDone('scheduled', 'max', 'pro', 'monthly', null), /until your next renewal/);
});

test('the done message names the plan that is on now, or the one that starts later', () => {
  assert.equal(changeDone('changed', 'pro', 'max', 'monthly', null), 'You’re on Max now.');
  const later = changeDone('scheduled', 'max', 'pro', 'yearly', new Date(2027, 0, 18).getTime());
  assert.match(later, /keep Max until January 18, 2027, then Pro starts at \$79\.99 a year/);
});
