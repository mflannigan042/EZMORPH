import { getAuth } from 'firebase-admin/auth';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import type Stripe from 'stripe';

import { customerIdFor, getOrCreateCustomer, syncEntitlement, uidForCustomer } from './billing.js';
import {
  BILLING,
  ENTITLEMENTS,
  PRICES,
  REVENUECAT_API_KEY,
  STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET,
  WEB_ORIGINS,
  db,
  isPeriod,
  isPlanId,
  priceProblem,
  stripe,
} from './config.js';
import { deleteReportsFor } from './report.js';
import { deleteRevenueCatCustomer } from './revenuecat.js';

export { aiEdit, getAiUsage } from './ai.js';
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
 */
export const createCheckoutSession = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in to subscribe.');

  // A page opened before yearly plans existed sends no period: it was showing monthly prices.
  const { plan, period = 'monthly', returnUrl } = (request.data ?? {}) as { plan?: unknown; period?: unknown; returnUrl?: unknown };
  if (!isPlanId(plan)) throw new HttpsError('invalid-argument', 'Choose Pro or Max.');
  if (!isPeriod(period)) throw new HttpsError('invalid-argument', 'Choose monthly or yearly.');
  const base = safeReturnUrl(returnUrl);

  const entitlement = (await db.collection(ENTITLEMENTS).doc(uid).get()).data();
  if (entitlement?.pro) {
    throw new HttpsError('failed-precondition', 'You already have a paid plan. Use Manage subscription to change it.');
  }

  const customer = await getOrCreateCustomer(uid, request.auth?.token.email);
  const lookupKey = PRICES[plan][period].key;
  const prices = await stripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  const price = prices.data[0];
  const problem = price ? priceProblem(price, plan, period) : 'is missing';
  if (!price || problem) {
    logger.error('Stripe price can’t be sold', { lookupKey, problem });
    throw new HttpsError('internal', 'That plan is not available right now.');
  }

  const metadata = { uid, plan, period };
  const params: Stripe.Checkout.SessionCreateParams = {
    mode: 'subscription',
    customer,
    client_reference_id: uid,
    line_items: [{ price: price.id, quantity: 1 }],
    managed_payments: { enabled: true },
    metadata,
    subscription_data: { metadata },
    success_url: `${base}?checkout=success`,
    cancel_url: `${base}?checkout=canceled`,
  };

  const session = await stripe().checkout.sessions.create(params);
  if (!session.url) throw new HttpsError('internal', 'Stripe did not return a checkout page.');
  return { url: session.url };
});

/** Opens the Stripe Customer Portal so the user can cancel, change card or see invoices. */
export const createPortalSession = onCall({ secrets: [STRIPE_SECRET_KEY] }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in first.');
  const returnUrl = safeReturnUrl((request.data as { returnUrl?: unknown } | undefined)?.returnUrl);

  const customer = await customerIdFor(uid);
  if (!customer) throw new HttpsError('failed-precondition', 'No web purchase found for this account.');

  const session = await stripe().billingPortal.sessions.create({ customer, return_url: returnUrl });
  return { url: session.url };
});

/**
 * Deletes the signed-in user's EZMorph account: cancels any website
 * subscription right away, deletes their RevenueCat customer, removes their
 * records, then deletes the Firebase Auth user. App Store and Google Play subscriptions can't be canceled from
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
    db.collection(ENTITLEMENTS).doc(uid).delete(),
    db.collection(BILLING).doc(uid).delete(),
    db.collection('aiUsage').doc(uid).delete(),
    db.collection('aiBlocked').doc(uid).delete(),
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
      await syncEntitlement(uid, customer);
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
      return;
    }

    default:
      return;
  }
}

/** Stripe webhook. Verifies the signature, then keeps entitlements/{uid} in step with Stripe. */
export const stripeWebhook = onRequest(
  { secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET] },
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
