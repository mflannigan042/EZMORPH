import assert from 'node:assert/strict';
import { test } from 'node:test';

import { asHtml, confirmationEmail, formatDay, planChangedEmail, refusedEmail, reminderDue, reminderEmail, type PlanTerms } from './planEmailRules.js';

const DAY = 86_400_000;
/** 3 PM in Chicago. */
const at = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d, 21);
const PRO: PlanTerms = { name: 'Pro', cents: 1299, unit: 'month', renewsAt: at(2027, 1, 31) };
const MAX_YEAR: PlanTerms = { name: 'Max', cents: 19999, unit: 'year', renewsAt: at(2027, 12, 31) };

test('dates are days in the seller’s time zone', () => {
  assert.equal(formatDay(Date.UTC(2027, 0, 1, 3)), 'December 31, 2026');
});

test('the confirmation states what was paid, the renewal terms and how to cancel', () => {
  const { subject, text } = confirmationEmail(PRO, { totalCents: 1393, taxCents: 94, at: at(2026, 12, 31) });
  assert.equal(subject, 'Your EZMorph Pro plan is active');
  for (const part of [
    'You paid $13.93 on December 31, 2026, including $0.94 tax',
    'renews automatically every month at $12.99 plus tax, next on January 31, 2027, until you cancel',
    'The minimum commitment is one month.',
    'press Cancel plan',
    'The last day to cancel before the next charge is January 30, 2027.',
    'Sold by Michael Flannigan, EZMorph',
    'support@ezmorph.app',
  ])
    assert.ok(text.includes(part), part);
});

test('a yearly plan talks about the year', () => {
  assert.match(planChangedEmail(MAX_YEAR).text, /every year at \$199\.99 plus tax.*minimum commitment is one year/);
});

test('the reminder says the date, the price and the last day to cancel', () => {
  const { text } = reminderEmail(MAX_YEAR);
  assert.match(text, /renews on December 31, 2027, and you will be charged \$199\.99 plus tax that day/);
  assert.match(text, /last day to cancel before the next charge is December 30, 2027/);
});

test('an old plan we can’t name still reads, and the refusal promises a full refund', () => {
  assert.match(reminderEmail({ ...PRO, name: null }).text, /^Your EZMorph plan renews/);
  assert.match(refusedEmail().text, /refunded the full amount/);
});

test('a yearly reminder is due 30 days before the last day to cancel, once per renewal', () => {
  const sub = { unit: 'year' as const, startedAt: at(2026, 12, 31), renewsAt: at(2027, 12, 31) };
  // The last day to cancel is December 30, so the first day it is due is November 30.
  assert.equal(reminderDue(sub, at(2027, 11, 29)), null);
  const key = reminderDue(sub, at(2027, 11, 30));
  assert.ok(key);
  // A missed run is caught up later under the same key, and never after it is too late to cancel.
  assert.equal(reminderDue(sub, at(2027, 12, 10)), key);
  assert.equal(reminderDue(sub, at(2027, 12, 31)), null);
  assert.notEqual(reminderDue({ ...sub, renewsAt: at(2028, 12, 31) }, at(2028, 11, 30)), key);
});

test('a monthly plan gets one reminder a year, before the anniversary', () => {
  const sub = { unit: 'month' as const, startedAt: at(2026, 12, 31), renewsAt: 0 };
  const keys = new Set<string>();
  for (let day = 0; day < 730; day++) {
    const key = reminderDue(sub, sub.startedAt + day * DAY);
    if (key) keys.add(key);
  }
  assert.deepEqual([...keys], ['year-1', 'year-2']);
  assert.equal(reminderDue(sub, at(2027, 6, 1)), null);
});

test('the HTML escapes text and links addresses without their full stop', () => {
  assert.equal(asHtml('a < b\n\nSee https://ezmorph.app/terms.'), '<p>a &lt; b</p>\n<p>See <a href="https://ezmorph.app/terms">https://ezmorph.app/terms</a>.</p>');
});
