import { FieldValue } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import { defineSecret } from 'firebase-functions/params';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import type Stripe from 'stripe';

import { STRIPE_SECRET_KEY, db, stripe } from './config.js';
import { asHtml, confirmationEmail, planChangedEmail, refusedEmail, reminderDue, reminderEmail, type Email, type PlanTerms } from './planEmailRules.js';
import { choiceForKey } from './plans.js';
import { PLAN_EMAIL_FROM, SUPPORT_EMAIL } from './seller.js';

/** API key of the email service (Resend, starts with re_). Any other value, such as "none", means emails are off. */
export const RESEND_API_KEY = defineSecret('RESEND_API_KEY');

/** Proof of which plan emails went out. Holds no email address, and is kept when an account is deleted. */
const PLAN_EMAILS = 'planEmails';

export const emailsReady = (): boolean => RESEND_API_KEY.value().trim().startsWith('re_');

/**
 * Sends one plan email, once. `key` names the email for good, so a repeated webhook or a second run sends nothing.
 * Throws when the service refuses it, so that Stripe or the scheduler tries again.
 */
async function sendOnce(key: string, about: { uid: string | null; subscription: string; kind: string }, to: string | null, email: Email): Promise<void> {
  if (!emailsReady()) {
    logger.warn('Plan email not sent: no email service is set up', { key, kind: about.kind });
    return;
  }
  if (!to) throw new Error(`No email address for ${key}`);
  const ref = db.collection(PLAN_EMAILS).doc(key);
  if ((await ref.get()).exists) return;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${RESEND_API_KEY.value().trim()}`, 'Idempotency-Key': key },
    body: JSON.stringify({ from: PLAN_EMAIL_FROM, to: [to], reply_to: SUPPORT_EMAIL, subject: email.subject, text: email.text, html: asHtml(email.text) }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Email service answered ${res.status} for ${key}`);
  const { id } = (await res.json()) as { id?: string };
  await ref.set({ ...about, text: email.text, providerId: id ?? null, sentAt: FieldValue.serverTimestamp() });
  logger.info('Plan email sent', { key, kind: about.kind });
}

function termsFrom(price: Stripe.Price, renewsAt: number): PlanTerms {
  const plan = choiceForKey(price.lookup_key)?.plan;
  return {
    name: plan === 'max' ? 'Max' : plan === 'pro' ? 'Pro' : null,
    // The price this person really pays, which can differ from today's for someone who subscribed earlier.
    cents: price.unit_amount ?? 0,
    unit: price.recurring?.interval === 'year' ? 'year' : 'month',
    renewsAt,
  };
}

const itemOf = (sub: Stripe.Subscription) => sub.items.data[0];
const termsNow = (sub: Stripe.Subscription) => termsFrom(itemOf(sub).price, itemOf(sub).current_period_end * 1000);

/** What the next renewal charges. A downgrade that waits for the period to end is a later phase of a schedule. */
async function termsAtRenewal(sub: Stripe.Subscription): Promise<PlanTerms> {
  const end = itemOf(sub).current_period_end;
  const schedule = typeof sub.schedule === 'string' ? await stripe().subscriptionSchedules.retrieve(sub.schedule) : sub.schedule;
  const next = schedule?.phases.find((p) => p.start_date >= end)?.items[0]?.price;
  if (!next) return termsNow(sub);
  const price = typeof next === 'string' ? await stripe().prices.retrieve(next) : next;
  return 'unit_amount' in price ? termsFrom(price, end * 1000) : termsNow(sub);
}

async function emailOf(customer: string | Stripe.Customer | Stripe.DeletedCustomer): Promise<string | null> {
  const c = typeof customer === 'string' ? await stripe().customers.retrieve(customer) : customer;
  return c.deleted ? null : c.email;
}

/** After a purchase: the renewal terms and how to cancel, in a form the customer can keep. */
export async function sendConfirmation(uid: string, session: Stripe.Checkout.Session, sub: Stripe.Subscription): Promise<void> {
  const paid = { totalCents: session.amount_total ?? 0, taxCents: session.total_details?.amount_tax ?? 0, at: session.created * 1000 };
  const to = session.customer_details?.email ?? (await emailOf(sub.customer));
  await sendOnce(`confirm-${sub.id}`, { uid, subscription: sub.id, kind: 'confirmation' }, to, confirmationEmail(termsNow(sub), paid));
}

/** After someone moves to another plan or billing period in the Customer Portal: the new terms. */
export async function sendPlanChanged(uid: string, eventId: string, sub: Stripe.Subscription): Promise<void> {
  await sendOnce(`changed-${eventId}`, { uid, subscription: sub.id, kind: 'plan-changed' }, await emailOf(sub.customer), planChangedEmail(termsNow(sub)));
}

export async function sendRefused(uid: string, session: Stripe.Checkout.Session, sub: Stripe.Subscription): Promise<void> {
  await sendOnce(`refused-${sub.id}`, { uid, subscription: sub.id, kind: 'refused' }, session.customer_details?.email ?? null, refusedEmail());
}

/** Every morning: the renewal reminders that are due (see reminderDue). */
export const sendRenewalReminders = onSchedule(
  { schedule: 'every day 09:00', timeZone: 'America/Chicago', secrets: [STRIPE_SECRET_KEY, RESEND_API_KEY], timeoutSeconds: 540, retryCount: 3 },
  async () => {
    const now = Date.now();
    let failed = 0;
    const subs = stripe().subscriptions.list({ status: 'active', limit: 100, expand: ['data.customer', 'data.schedule'] });
    for await (const sub of subs) {
      if (sub.cancel_at || sub.cancel_at_period_end || !itemOf(sub)) continue;
      const { unit, renewsAt } = termsNow(sub);
      const cycle = reminderDue({ unit, startedAt: sub.start_date * 1000, renewsAt }, now);
      if (!cycle) continue;
      try {
        const about = { uid: sub.metadata.uid ?? null, subscription: sub.id, kind: 'reminder' };
        await sendOnce(`remind-${sub.id}-${cycle}`, about, await emailOf(sub.customer), reminderEmail(await termsAtRenewal(sub)));
      } catch (err) {
        failed++;
        logger.error('Renewal reminder failed', { subscription: sub.id, err: String(err) });
      }
    }
    // The scheduler runs it again; the ones that went out are not sent twice.
    if (failed) throw new Error(`${failed} renewal reminders were not sent`);
  },
);
