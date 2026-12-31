import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PLAN_CONSENT_VERSION } from '../../constants/agreements.ts';
import { priceOf } from '../../constants/plans.ts';
import { addMonths, AVAILABLE_ON, changeDone, changeNote, deleteWarning, formatDate, manageNote, renewalNote, renewalTerms } from './copy.ts';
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

const PLATFORMS = ['web', 'android', 'ios'] as const;
const allText = (t: ReturnType<typeof renewalTerms>) => [t.headline, ...t.lines.map((l) => [l.lead, l.text].filter(Boolean).join(' ')), t.consent].join('\n');

// These are the words people agree to. If this fails because you changed them, set a new PLAN_CONSENT_VERSION too.
test('the renewal box for Pro by the month on the web says exactly this', () => {
  assert.equal(PLAN_CONSENT_VERSION, '2026-12-31');
  assert.equal(
    allText(renewalTerms(month('pro'), DEC_18, 'web')),
    [
      'Pro, billed monthly: $12.99 plus tax',
      'Renews automatically. You pay $12.99 plus tax when you complete checkout, and again every month from January 18, 2027, until you cancel. Checkout shows the total with tax.',
      'Minimum commitment: one month.',
      'Cancel anytime in Settings with Cancel plan. Cancel before January 18, 2027 to avoid the next charge. You keep Pro until the end of the period you paid for.',
      'Refunds. We generally don’t refund unused time or a change of mind. See section 3 of the Terms.',
      'AI edits. 75 a month. Unused edits don’t carry over. A daily limit shared by all customers can pause the AI tools.',
      'Price changes. You pay a higher price only if you agree to it.',
      'Sold by Michael Flannigan, EZMorph, to customers in the United States only. If your billing address is in another country, we cancel the plan and refund you in full. Payment is processed by Link.',
      'I agree that Pro renews automatically every month at $12.99 plus tax until I cancel, and I agree to the ',
    ].join('\n'),
  );
});

test('every plan, period and store shows its own price, date and commitment, and never a trial', () => {
  for (const platform of PLATFORMS) {
    for (const plan of PLANS) {
      for (const choice of [month(plan), year(plan)]) {
        const t = renewalTerms(choice, DEC_18, platform);
        const unit = choice.period === 'yearly' ? 'year' : 'month';
        const price = `${priceOf(plan, choice.period)} plus tax`;
        const text = allText(t);
        assert.ok(t.headline.endsWith(price));
        assert.ok(t.consent.includes(`every ${unit} at ${price}`));
        assert.ok(text.includes(`Minimum commitment: one ${unit}.`));
        assert.ok(text.includes(choice.period === 'yearly' ? 'from December 18, 2027' : 'from January 18, 2027'));
        assert.doesNotMatch(text, /trial|free for/i);
      }
    }
  }
});

test('each store is named only in its own app', () => {
  assert.doesNotMatch(allText(renewalTerms(month('pro'), DEC_18, 'web')), /Google|Apple|App Store/);
  const android = allText(renewalTerms(month('pro'), DEC_18, 'android'));
  assert.match(android, /Google Play/);
  assert.doesNotMatch(android, /App Store|Apple|iPhone|Link/);
  const ios = allText(renewalTerms(month('pro'), DEC_18, 'ios'));
  assert.match(ios, /Apple/);
  assert.doesNotMatch(ios, /Google|Link/);
});

test('the availability line does not promise an iPhone app in release 1', () => {
  assert.doesNotMatch(AVAILABLE_ON, /iPhone|iOS|App Store/i);
  assert.match(AVAILABLE_ON, /Android and the web/);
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

const JAN_18 = new Date(2027, 0, 18).getTime();

test('a plan that renews says when, for how much and that it can be canceled', () => {
  assert.equal(
    renewalNote({ ...paid('stripe'), status: 'active', period: 'monthly', renewsAt: JAN_18 }),
    'Pro renews on January 18, 2027 for $12.99 plus tax. Cancel anytime and keep Pro until then.',
  );
  assert.equal(renewalNote({ ...paid('stripe'), endsAt: JAN_18 }), null);
  assert.equal(renewalNote(NO_ENTITLEMENT), null);
});

test('deleting the account warns about paid time, and offers to cancel instead only when that helps', () => {
  const active = deleteWarning({ ...paid('stripe'), status: 'active', renewsAt: JAN_18 });
  assert.equal(
    active?.text,
    'Your Pro plan will end now. You paid for it until January 18, 2027. Deleting your account ends it today, and the rest is not automatically refunded.',
  );
  assert.equal(active?.keepUntil, 'January 18, 2027');
  const canceled = deleteWarning({ ...paid('stripe', 'max'), status: 'active', endsAt: JAN_18 });
  assert.match(canceled?.text ?? '', /Your Max plan will end now\. You paid for it until January 18, 2027/);
  assert.equal(canceled?.keepUntil, null);
});

test('an unpaid period is never described as paid for', () => {
  assert.doesNotMatch(deleteWarning({ ...paid('stripe'), status: 'past_due', renewsAt: JAN_18 })?.text ?? '', /paid for/);
});

test('a store plan is not canceled by deleting the account, and Free has nothing to warn about', () => {
  assert.match(deleteWarning(paid('play_store'))?.text ?? '', /Google Play and is not canceled/);
  assert.equal(deleteWarning(NO_ENTITLEMENT), null);
});
