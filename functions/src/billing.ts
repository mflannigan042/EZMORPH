import { FieldValue } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import type Stripe from 'stripe';

import { BILLING, ENTITLEMENTS, STRIPE_SECRET_KEY, db, stripe } from './config.js';
import { entitlementFrom, type Entitlement } from './entitlement.js';
import { shouldWriteEntitlement } from './revenuecatRules.js';
import { customerField, isLiveKey } from './stripeMode.js';

export type EntitlementDoc = Entitlement & { updatedAt: FieldValue };

/** Where the customer ID for the Stripe mode in use is kept. */
const idField = () => customerField(isLiveKey(STRIPE_SECRET_KEY.value()));

/** Returns the user's Stripe customer ID, creating the customer on first purchase. */
export async function getOrCreateCustomer(uid: string, email: string | undefined): Promise<string> {
  const ref = db.collection(BILLING).doc(uid);
  const snap = await ref.get();
  const field = idField();
  const existing = snap.get(field) as string | undefined;
  if (existing) return existing;

  const customer = await stripe().customers.create(
    { email, metadata: { firebaseUID: uid } },
    { idempotencyKey: `ezmorph-customer-${uid}` },
  );
  await ref.set({ [field]: customer.id, createdAt: FieldValue.serverTimestamp() }, { merge: true });
  return customer.id;
}

export async function customerIdFor(uid: string): Promise<string | null> {
  const snap = await db.collection(BILLING).doc(uid).get();
  return (snap.get(idField()) as string | undefined) ?? null;
}

/** Finds the Firebase user that owns a Stripe customer. */
export async function uidForCustomer(customerId: string): Promise<string | null> {
  const customer = await stripe().customers.retrieve(customerId);
  if (customer.deleted) return null;
  return customer.metadata.firebaseUID ?? null;
}

/**
 * Rebuilds entitlements/{uid} from Stripe's current state. Reading the latest
 * state (instead of trusting one event's payload) makes the webhook safe to
 * replay and immune to events arriving out of order.
 */
export async function syncEntitlement(uid: string, customerId: string): Promise<EntitlementDoc> {
  const subs = await stripe().subscriptions.list({ customer: customerId, status: 'all', limit: 20 });
  const doc: EntitlementDoc = { ...entitlementFrom(subs.data), updatedAt: FieldValue.serverTimestamp() };

  const ref = db.collection(ENTITLEMENTS).doc(uid);
  // Stripe finding no paid plan must not switch off a plan that Google Play granted (see shouldWriteEntitlement).
  if (!shouldWriteEntitlement((await ref.get()).data(), doc)) {
    logger.info('Kept the plan granted by another store', { uid });
    return doc;
  }
  await ref.set(doc);
  logger.info('Entitlement synced', { uid, pro: doc.pro, plan: doc.plan, status: doc.status });
  return doc;
}
