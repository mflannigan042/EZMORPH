import { FieldValue } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import type Stripe from 'stripe';

import { BILLING, ENTITLEMENTS, db, stripe } from './config.js';
import { ACCESS_STATUSES, entitlementFrom, type Entitlement } from './entitlement.js';
import { shouldWriteEntitlement } from './revenuecatRules.js';

export type EntitlementDoc = Entitlement & { updatedAt: FieldValue };

/** Returns the user's Stripe customer ID, creating the customer on first purchase. */
export async function getOrCreateCustomer(uid: string, email: string | undefined): Promise<string> {
  const ref = db.collection(BILLING).doc(uid);
  const snap = await ref.get();
  const existing = snap.get('stripeCustomerId') as string | undefined;
  if (existing) return existing;

  const customer = await stripe().customers.create(
    { email, metadata: { firebaseUID: uid } },
    { idempotencyKey: `ezmorph-customer-${uid}` },
  );
  await ref.set({ stripeCustomerId: customer.id, createdAt: FieldValue.serverTimestamp() }, { merge: true });
  return customer.id;
}

export async function customerIdFor(uid: string): Promise<string | null> {
  const snap = await db.collection(BILLING).doc(uid).get();
  return (snap.get('stripeCustomerId') as string | undefined) ?? null;
}

/** Finds the Firebase user that owns a Stripe customer. */
export async function uidForCustomer(customerId: string): Promise<string | null> {
  const customer = await stripe().customers.retrieve(customerId);
  if (customer.deleted) return null;
  return customer.metadata.firebaseUID ?? null;
}

/** True if this customer has ever had a subscription (used to give the free trial only once). */
export async function hasHadSubscription(customerId: string): Promise<boolean> {
  const subs = await stripe().subscriptions.list({ customer: customerId, status: 'all', limit: 1 });
  return subs.data.length > 0;
}

/**
 * Rebuilds entitlements/{uid} from Stripe's current state. Reading the latest
 * state (instead of trusting one event's payload) makes the webhook safe to
 * replay and immune to events arriving out of order.
 */
export async function syncEntitlement(uid: string, customerId: string): Promise<EntitlementDoc> {
  const [subs, billing] = await Promise.all([
    stripe().subscriptions.list({ customer: customerId, status: 'all', limit: 20 }),
    db.collection(BILLING).doc(uid).get(),
  ]);
  const doc: EntitlementDoc = {
    ...entitlementFrom(subs.data, billing.get('lifetime') === true),
    updatedAt: FieldValue.serverTimestamp(),
  };

  const ref = db.collection(ENTITLEMENTS).doc(uid);
  // Stripe finding no Pro must not switch off Pro that Google Play granted (see shouldWriteEntitlement).
  if (!shouldWriteEntitlement((await ref.get()).data(), doc)) {
    logger.info('Kept the Pro access granted by another store', { uid });
    return doc;
  }
  await ref.set(doc);
  logger.info('Entitlement synced', { uid, pro: doc.pro, plan: doc.plan, status: doc.status });
  return doc;
}

/** Records a paid Lifetime purchase and stops any running subscription from renewing. */
export async function grantLifetime(uid: string, customerId: string, paymentIntentId: string | null) {
  await db
    .collection(BILLING)
    .doc(uid)
    .set(
      { lifetime: true, lifetimePaymentIntent: paymentIntentId, lifetimeAt: FieldValue.serverTimestamp() },
      { merge: true },
    );

  const subs = await stripe().subscriptions.list({ customer: customerId, status: 'all', limit: 20 });
  for (const sub of subs.data) {
    if (!ACCESS_STATUSES.has(sub.status) || sub.cancel_at_period_end) continue;
    try {
      await stripe().subscriptions.update(sub.id, { cancel_at_period_end: true });
    } catch (err) {
      // Lifetime access is already granted; a renewal the customer can cancel in the portal is not fatal.
      logger.warn('Could not stop subscription after Lifetime purchase', { uid, subscription: sub.id, err });
    }
  }
  await syncEntitlement(uid, customerId);
}

/** Removes Lifetime access after a full refund. */
export async function revokeLifetime(uid: string, customerId: string) {
  await db.collection(BILLING).doc(uid).set({ lifetime: false, lifetimeRevokedAt: FieldValue.serverTimestamp() }, { merge: true });
  await syncEntitlement(uid, customerId);
}
