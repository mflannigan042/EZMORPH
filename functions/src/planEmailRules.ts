import { sellerLine, SITE_URL, SUPPORT_EMAIL } from './seller.js';

/**
 * EZMorph's own plan emails: what they say and when a reminder is due. No Firebase or network, so they can be tested.
 * Minnesota, California, New York and Illinois each want a confirmation the customer can keep, and a reminder before a
 * yearly renewal. Sent exactly 30 days before the last day to cancel, one reminder fits all of their windows.
 */

/** Every date in an email is a day in the seller's time zone. */
const ZONE = 'America/Chicago';
const DAY_MS = 86_400_000;
export const REMIND_DAYS = 30;

export type PlanTerms = {
  /** "Pro" or "Max"; null for an old price whose plan we can't name. */
  name: string | null;
  cents: number;
  unit: 'month' | 'year';
  renewsAt: number;
};

export type Email = { subject: string; text: string };

export const formatDay = (ms: number): string =>
  new Date(ms).toLocaleDateString('en-US', { timeZone: ZONE, month: 'long', day: 'numeric', year: 'numeric' });

export const formatCents = (cents: number): string => {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
};

/** The calendar day of a moment in ZONE, as a day number, so days can be subtracted across clock changes. */
function dayNumber(ms: number): number {
  const [y, m, d] = new Date(ms).toLocaleDateString('en-CA', { timeZone: ZONE }).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

/** The last day on which canceling stops the next charge: the day before the renewal date. */
const lastDayToCancel = (renewsAt: number): string =>
  new Date((dayNumber(renewsAt) - 1) * DAY_MS).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });

/**
 * The key of the reminder that is due now, or null. A yearly plan gets one before every renewal; a monthly plan one a
 * year, before each anniversary. A missed day is caught up on the next run, until the last day to cancel has passed.
 */
export function reminderDue(sub: { unit: 'month' | 'year'; startedAt: number; renewsAt: number }, now: number): string | null {
  const due = (at: number) => {
    const left = dayNumber(at) - 1 - dayNumber(now);
    return left >= 0 && left <= REMIND_DAYS;
  };
  if (sub.unit === 'year') return due(sub.renewsAt) ? `renewal-${dayNumber(sub.renewsAt)}` : null;
  const start = new Date(sub.startedAt);
  for (let year = 1; ; year++) {
    const anniversary = Date.UTC(start.getUTCFullYear() + year, start.getUTCMonth(), start.getUTCDate(), 18);
    if (due(anniversary)) return `year-${year}`;
    if (anniversary > now) return null;
  }
}

const called = (t: PlanTerms) => (t.name ? `EZMorph ${t.name} plan` : 'EZMorph plan');
const price = (t: PlanTerms) => `${formatCents(t.cents)} plus tax`;

const howToCancel = (t: PlanTerms) =>
  `To cancel: sign in at ${SITE_URL}/settings and press Cancel plan, or email ${SUPPORT_EMAIL}. The last day to cancel before the next charge is ${lastDayToCancel(t.renewsAt)}. You keep your plan until the end of the period you paid for.`;

const renews = (t: PlanTerms) =>
  `It renews automatically every ${t.unit} at ${price(t)}, next on ${formatDay(t.renewsAt)}, until you cancel. The minimum commitment is one ${t.unit}. You will pay a higher price only if you agree to it.`;

const refunds = `We generally don’t refund unused time. The refund rules are in our Terms: ${SITE_URL}/terms`;
const footer = () => `${sellerLine()}. Payment processed by Link. Questions? Email ${SUPPORT_EMAIL}.`;
const letter = (subject: string, paragraphs: string[]): Email => ({ subject, text: [...paragraphs, footer()].join('\n\n') });

export function confirmationEmail(t: PlanTerms, paid: { totalCents: number; taxCents: number; at: number }): Email {
  return letter(`Your ${called(t)} is active`, [
    `You paid ${formatCents(paid.totalCents)} on ${formatDay(paid.at)}, including ${formatCents(paid.taxCents)} tax, for your ${called(t)}. ${renews(t)}`,
    howToCancel(t),
    refunds,
  ]);
}

export function planChangedEmail(t: PlanTerms): Email {
  return letter(`You are now on the ${called(t)}`, [`Your plan has changed to the ${called(t)}. ${renews(t)}`, howToCancel(t), refunds]);
}

export function reminderEmail(t: PlanTerms): Email {
  return letter('Your EZMorph plan renews soon', [
    `Your ${called(t)} renews on ${formatDay(t.renewsAt)}, and you will be charged ${price(t)} that day. It continues every ${t.unit} until you cancel.`,
    howToCancel(t),
  ]);
}

export function refusedEmail(): Email {
  return letter('Your EZMorph purchase was canceled and refunded', [
    'EZMorph sells paid plans only to customers in the United States for now, and your billing address is in another country. We canceled your plan and refunded the full amount. Your bank may take a few days to show it.',
    'Your free account still works.',
  ]);
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The same words as simple HTML, with the web addresses as links. */
export const asHtml = (text: string): string =>
  text
    .split('\n\n')
    .map((p) => `<p>${escape(p).replace(/https:\/\/[^\s,]*[^\s,.]/g, (url) => `<a href="${url}">${url}</a>`)}</p>`)
    .join('\n');
