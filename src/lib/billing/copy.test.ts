import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addMonths, AVAILABLE_ON, changeDone, changeNote, firstCharge, formatDate, manageNote, termsFor } from './copy.ts';
import { NO_ENTITLEMENT, type Entitlement } from './types.ts';

const DEC_18 = new Date(2026, 11, 18, 15, 30);
const PLANS = ['pro', 'ultimate', 'max'] as const;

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
  assert.equal(firstCharge('pro', DEC_18).headline, '$39.99 charged today, December 18, 2026.');
  assert.equal(firstCharge('ultimate', DEC_18).headline, '$59 charged today, December 18, 2026.');
  assert.equal(firstCharge('max', DEC_18).headline, '$259 charged today, December 18, 2026.');
});

test('the detail says when it renews, and never promises a trial', () => {
  for (const plan of PLANS) {
    const { headline, detail } = firstCharge(plan, DEC_18);
    assert.match(detail, /renews on January 18, 2027, and every month after, until you cancel/);
    assert.doesNotMatch(`${headline} ${detail}`, /trial|free for|\$0 today/i);
  }
});

test('the availability line does not promise an iPhone app in release 1', () => {
  assert.doesNotMatch(AVAILABLE_ON, /iPhone|iOS|App Store/i);
  assert.match(AVAILABLE_ON, /Android and the web/);
});

test('Android terms name Google Play, never the App Store', () => {
  for (const plan of PLANS) {
    const text = termsFor(plan, 'android');
    assert.match(text, /Google Play/, plan);
    assert.doesNotMatch(text, /App Store|Apple|iPhone/i, plan);
  }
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
    assert.match(text, /tax/, plan);
    assert.doesNotMatch(text, /Google Play|App Store/i, plan);
  }
});

test('the terms state each plan’s own monthly price and no trial', () => {
  assert.match(termsFor('pro', 'web'), /^\$39\.99 per month/);
  assert.match(termsFor('ultimate', 'android'), /^\$59 per month/);
  assert.match(termsFor('max', 'ios'), /^\$259 per month/);
  for (const platform of ['web', 'android', 'ios'] as const) assert.match(termsFor('pro', platform), /No free trial/);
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
  const note = changeNote('pro', 'ultimate', new Date(2027, 0, 18).getTime());
  assert.match(note, /Pay the difference/);
  assert.match(note, /Ultimate renews on January 18, 2027 at \$59\b/);
});

test('a downgrade waits for the paid month and keeps the current plan until then', () => {
  const note = changeNote('max', 'pro', new Date(2027, 0, 18).getTime());
  assert.match(note, /Starts on January 18, 2027/);
  assert.match(note, /keep Max until then/);
  assert.doesNotMatch(note, /Pay the difference/);
});

test('without a renewal date the change notes still read', () => {
  assert.match(changeNote('pro', 'max', null), /your next renewal/);
  assert.match(changeDone('scheduled', 'max', 'pro', null), /until your next renewal/);
});

test('the done message names the plan that is on now, or the one that starts later', () => {
  assert.equal(changeDone('changed', 'pro', 'max', null), 'You’re on Max now.');
  const later = changeDone('scheduled', 'ultimate', 'pro', new Date(2027, 0, 18).getTime());
  assert.match(later, /keep Ultimate until January 18, 2027, then Pro starts at \$39\.99 a month/);
});
