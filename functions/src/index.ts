import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import type Stripe from 'stripe';

import { requirePlanConsent, requireSignUpAgreement, savePlanConsent } from './agreements.js';
import { customerIdFor, getOrCreateCustomer, syncEntitlement, uidForCustomer } from './billing.js';
import {
  AGREEMENTS,
  BILLING,
  ENTITLEMENTS,
  PLAN_CONSENTS,
  PRICES,
  REVENUECAT_API_KEY,
  STRIPE_SECRET_KEY,
  STRIPE_TERMS_BOX,
  STRIPE_WEBHOOK_SECRET,
  WEB_ORIGINS,
  db,
  isPeriod,
  isPlanId,
  priceProblem,
  stripe,
} from './config.js';
import { RESEND_API_KEY, emailsReady, sendConfirmation, sendPlanChanged, sendRefused } from './planEmails.js';
import { deleteReportsFor } from './report.js';
import { deleteRevenueCatCustomer } from './revenuecat.js';
import { REFUSED_COUNTRY, isForeignSale, saleBlockers } from './saleRules.js';
import { SELLER_ADDRESS } from './seller.js';
import { isLiveKey } from './stripeMode.js';

export { aiEdit, getAiUsage } from './ai.js';
export { recordPlanConsent, signUpAgreement } from './agreements.js';
export { sendRenewalReminders } from './planEmails.js';
export { reportAiResult } from './report.js';
export { revenuecatWebhook, syncPlayEntitlement } from './revenuecat.js';
export { upscaleImage } from './upscale.js';

/** Accepts only return URLs on EZMorph's own web origins, so Checkout can't be used as an open redirect. */
function safeReturnUrl(raw: unknown): string {
  if (typeof raw !== 'string') throw new HttpsError('invalid-argument', 'returnUrl is required.');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpsError('invalid-argument', 'returnUrl is not a valid URL.');
  }
  const allowed = WEB_ORIGINS.value()
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (!allowed.includes(url.origin)) {
    throw new HttpsError('permission-denied', `Return URL origin ${url.origin} is not allowed.`);
  }
  return `${url.origin}${url.pathname}`;
}

/**
 * Starts a Stripe Checkout (Managed Payments) for the signed-in user and returns the hosted page URL.
 * Every plan is a monthly or yearly subscription with no free trial. Someone who already has a paid plan changes
 * plan in the Customer Portal instead (see createPortalSession), so a second subscription can't be started here.
 * `consent` is the version of the renewal box the person ticked; it is saved before Checkout opens. With a live price,
 * nothing is sold until everything in saleBlockers is in place.
 */
export const createCheckoutSession = onCall({ secrets: [STRIPE_SECRET_KEY, RESEND_API_KEY] }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in to subscribe.');

  // A page opened before yearly plans existed sends no period: it was showing monthly prices.
  const { plan, period = 'monthly', returnUrl, consent } = (request.data ?? {}) as Record<string, unknown>;
  if (!isPlanId(plan)) throw new HttpsError('invalid-argument', 'Choose Pro or Max.');
  if (!isPeriod(period)) throw new HttpsError('invalid-argument', 'Choose monthly or yearly.');
  requirePlanConsent(consent);
  const base = safeReturnUrl(returnUrl);

  const entitlement = (await db.collection(ENTITLEMENTS).doc(uid).get()).data();
  if (entitlement?.pro) {
    throw new HttpsError('failed-precondition', 'You already have a paid plan. Open Settings to change or cancel it.');
  }
  await requireSignUpAgreement(uid);

  const customer = await getOrCreateCustomer(uid, request.auth?.token.email);
  const lookupKey = PRICES[plan][period].key;
  const prices = await stripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = prices.data[0];
  const problem = price ? priceProblem(price, plan, period) : 'is missing';
  if (!price || problem) {
    logger.error('Stripe price can’t be sold', { lookupKey, problem });
    throw new HttpsError('internal', 'That plan is not available right now.');
  }

  const blockers = saleBlockers(price.livemode, {
    emails: emailsReady(),
    address: SELLER_ADDRESS !== '',
    termsBox: STRIPE_TERMS_BOX.value() === 'on',
  });
  if (blockers.length) {
    logger.error('Real sales are off until these are set', { blockers });
    throw new HttpsError('internal', 'Paid plans aren’t on sale yet. Please try again later.');
  }

  // A sale refused earlier for its country is history now; otherwise the app would show that again after paying.
  if (entitlement?.status === REFUSED_COUNTRY) await db.collection(ENTITLEMENTS).doc(uid).set({ status: null }, { merge: true });

  const consentId = await savePlanConsent(uid, plan, period, consent, 'web');
  const metadata = { uid, plan, period, consentId };
  const params: Stripe.Checkout.SessionCreateParams = {
    mode: 'subscription',
    customer,
    client_reference_id: uid,
    line_items: [{ price: price.id, quantity: 1 }],
    managed_payments: { enabled: true },
    ...(STRIPE_TERMS_BOX.value() === 'on' ? { consent_collection: { terms_of_service: 'required' as const } } : null),
    metadata,
    subscription_data: { metadata },
    success_url: `${base}?checkout=success`,
    cancel_url: `${base}?checkout=canceled`,
  };

  const session = await stripe().checkout.sessions.create(params);
  if (!session.url) throw new HttpsError('internal', 'Stripe did not return a checkout page.');
  return { url: session.url };
});

/** Whether purchases are real, so the plans screen can say when checkout is only a test. */
export const checkoutMode = onCall({ secrets: [STRIPE_SECRET_KEY] }, () => ({ live: isLiveKey(STRIPE_SECRET_KEY.value()) }));

/**
 * Opens the Stripe Customer Portal so the user can change plan or card, see invoices or cancel. With `cancel` it opens
 * straight on the page that cancels their plan.
 */
export const createPortalSession = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  const data = (request.data ?? {}) as { returnUrl?: unknown; cancel?: unknown };
  const returnUrl = safeReturnUrl(data.returnUrl);

  const customer = await customerIdFor(uid);
  if (!customer) throw new HttpsError('failed-precondition', 'No web purchase found for this account.');

  const params: Stripe.BillingPortal.SessionCreateParams = { customer, return_url: returnUrl };
  if (data.cancel === true) {
    const subscription = (await db.collection(ENTITLEMENTS).doc(uid).get()).get('subscriptionId') as string | null | undefined;
    if (!subscription) throw new HttpsError('failed-precondition', 'No plan to cancel was found on this account.');
    params.flow_data = {
      type: 'subscription_cancel',
      subscription_cancel: { subscription },
      after_completion: { type: 'redirect', redirect: { return_url: returnUrl } },
    };
  }
  const session = await stripe().billingPortal.sessions.create(params);
  return { url: session.url };
});

/**
 * Deletes the signed-in user's EZMorph account: cancels any website
 * subscription right away, deletes their RevenueCat customer, removes their
 * records (except the renewal agreements and the list of plan emails sent, which the law wants kept), then deletes the
 * Firebase Auth user. App Store and Google Play subscriptions can't be canceled from
 * here; the app tells people to cancel those in their store settings.
 * TODO(apple, release 2): revoke the Sign in with Apple token here once the Apple
 * Developer account exists (required by App Store guideline 5.1.1(v)).
 */
export const deleteAccount = onCall({ secrets: [STRIPE_SECRET_KEY, REVENUECAT_API_KEY] }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to delete your account.');

  const customer = await customerIdFor(uid);
  if (customer) {
    const subs = await stripe().subscriptions.list({ customer, status: 'all', limit: 20 });
    for (const sub of subs.data) {
      if (sub.status === 'canceled' || sub.status === 'incomplete_expired') continue;
      await stripe().subscriptions.cancel(sub.id);
    }
    // Stripe keeps its own transaction records for tax and legal reasons; we
    // drop our link to the customer and mark it so support can tell it was closed.
    await stripe()
      .customers.update(customer, { metadata: { firebaseUID: '', deletedFirebaseUID: uid } })
      .catch((err) => logger.warn('Could not mark Stripe customer as deleted', { uid, err: String(err) }));
  }

  // The RevenueCat purchase record goes before our own records and the Firebase user, so if RevenueCat is
  // down the person can try again with everything still in place. Google Play subscriptions keep billing
  // until they cancel in Play; the app says so.
  let revenueCat: 'deleted' | 'absent' | 'skipped';
  try {
    revenueCat = await deleteRevenueCatCustomer(uid);
  } catch (err) {
    logger.error('Could not delete the RevenueCat customer; account kept so it can be retried', { uid, err: String(err) });
    throw new HttpsError('unavailable', 'We couldn’t finish deleting your account. Nothing was lost; please try again in a few minutes.');
  }

  await Promise.all([
    db.collection(AGREEMENTS).doc(uid).delete(),
    db.collection(ENTITLEMENTS).doc(uid).delete(),
    db.collection(BILLING).doc(uid).delete(),
    db.collection('aiUsage').doc(uid).delete(),
    deleteReportsFor(uid),
  ]);

  try {
    await getAuth().deleteUser(uid);
  } catch (err) {
    if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
  }
  logger.info('Account deleted', { uid, hadStripeCustomer: Boolean(customer), revenueCat });
  return { deleted: true };
});

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

/** Cancels and fully refunds a plan bought from outside the United States. Safe to run again after a failure. */
async function refuseForeignSale(uid: string, customer: string, session: Stripe.Checkout.Session, sub: Stripe.Subscription) {
  if (sub.metadata.refused !== REFUSED_COUNTRY) await stripe().subscriptions.update(sub.id, { metadata: { refused: REFUSED_COUNTRY } });
  if (sub.status !== 'canceled') await stripe().subscriptions.cancel(sub.id);
  await syncEntitlement(uid, customer);

  const invoice = idOf(session.invoice);
  const payments = invoice ? (await stripe().invoicePayments.list({ invoice, status: 'paid' })).data : [];
  if (!payments.length) logger.error('A refused sale has no payment to refund; check it in Stripe', { subscription: sub.id });
  for (const { payment } of payments) {
    const intent = idOf(payment.payment_intent);
    const target = intent ? { payment_intent: intent } : { charge: idOf(payment.charge) ?? undefined };
    await stripe()
      .refunds.create(target, { idempotencyKey: `refuse-${sub.id}-${intent ?? target.charge}` })
      .catch((err: { code?: string }) => {
        if (err.code !== 'charge_already_refunded') throw err;
      });
  }
  logger.warn('Refused and refunded a sale outside the United States', { uid, subscription: sub.id });
  await sendRefused(uid, session, sub);
}

/** A paid Checkout: turns the plan on, ties the renewal agreement to it and sends the confirmation. */
async function completeSale(uid: string, customer: string, session: Stripe.Checkout.Session) {
  const id = idOf(session.subscription);
  const sub = id ? await stripe().subscriptions.retrieve(id) : null;
  const country = session.customer_details?.address?.country;
  if (sub && isForeignSale(country)) return refuseForeignSale(uid, customer, session, sub);
  if (!country) logger.error('A sale has no billing country; check it in Stripe', { session: session.id });

  await syncEntitlement(uid, customer);
  if (!sub) return;
  const consentId = session.metadata?.consentId;
  if (consentId) await db.collection(PLAN_CONSENTS).doc(consentId).set({ subscriptionId: sub.id, paidAt: FieldValue.serverTimestamp() }, { merge: true });
  await sendConfirmation(uid, session, sub);
}

async function handleEvent(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object;
      const customer = idOf(session.customer);
      const uid = session.client_reference_id ?? session.metadata?.uid ?? null;
      if (!uid || !customer) {
        logger.warn('Checkout session without user or customer', { session: session.id });
        return;
      }
      // A delayed payment comes back as async_payment_succeeded.
      if (session.payment_status === 'unpaid') return;
      await completeSale(uid, customer, session);
      return;
    }

    case 'checkout.session.async_payment_failed':
      logger.info('Delayed payment failed; no access granted', { session: event.data.object.id });
      return;

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
    case 'customer.subscription.paused':
    case 'customer.subscription.resumed': {
      const sub = event.data.object;
      const customer = idOf(sub.customer);
      if (!customer) return;
      const uid = sub.metadata?.uid ?? (await uidForCustomer(customer));
      if (!uid) {
        logger.warn('Subscription for a customer with no EZMorph user', { customer, subscription: sub.id });
        return;
      }
      if ((await customerIdFor(uid)) !== customer) {
        // The account was deleted (or relinked); nothing to keep in sync.
        logger.info('Ignoring subscription event for a deleted account', { uid, subscription: sub.id });
        return;
      }
      await syncEntitlement(uid, customer);
      if (event.type === 'customer.subscription.updated' && sub.status === 'active') {
        const before = event.data.previous_attributes?.items?.data[0]?.price?.id;
        if (before && before !== sub.items.data[0]?.price.id) await sendPlanChanged(uid, event.id, sub);
      }
      return;
    }

    default:
      return;
  }
}

/** Stripe webhook. Verifies the signature, then keeps entitlements/{uid} in step with Stripe. */
export const stripeWebhook = onRequest(
  { secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RESEND_API_KEY] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method not allowed');
      return;
    }
    const signature = req.header('stripe-signature');
    if (!signature) {
      res.status(400).send('Missing Stripe-Signature header');
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe().webhooks.constructEvent(req.rawBody, signature, STRIPE_WEBHOOK_SECRET.value());
    } catch (err) {
      logger.warn('Rejected webhook with a bad signature', { err: String(err) });
      res.status(400).send('Invalid signature');
      return;
    }

    try {
      await handleEvent(event);
      res.json({ received: true });
    } catch (err) {
      // A 500 makes Stripe retry the event later.
      logger.error('Webhook handling failed', { type: event.type, id: event.id, err: String(err) });
      res.status(500).send('Webhook handler error');
    }
  },
);
