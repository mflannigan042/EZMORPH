import { FieldValue } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import type Stripe from 'stripe';

import { BILLING, ENTITLEMENTS, PRICE_LOOKUP_KEYS, db, stripe, type PlanId } from './config.js';

/** Subscription statuses that still give Pro access (past_due keeps access while Stripe retries the card). */
const ACCESS_STATUSES = new Set<Stripe.Subscription.Status>(['active', 'trialing', 'past_due']);
const STATUS_RANK: Partial<Record<Stripe.Subscription.Status, number>> = { active: 3, trialing: 2, past_due: 1 };

export type EntitlementDoc = {
  pro: boolean;
  plan: PlanId | null;
  status: string | null;
  source: 'stripe';
  renewsAt: number | null;
  endsAt: number | null;
  trialEndsAt: number | null;
  subscriptionId: string | null;
  updatedAt: FieldValue;
};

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

function planOf(sub: Stripe.Subscription): PlanId | null {
  const key = sub.items.data[0]?.price.lookup_key;
  const match = (Object.keys(PRICE_LOOKUP_KEYS) as PlanId[]).find((id) => PRICE_LOOKUP_KEYS[id] === key);
  return match ?? null;
}

function ms(seconds: number | null | undefined): number | null {
  return seconds ? seconds * 1000 : null;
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
  const lifetime = billing.get('lifetime') === true;

  const current = subs.data
    .filter((s) => ACCESS_STATUSES.has(s.status))
    .sort((a, b) => (STATUS_RANK[b.status] ?? 0) - (STATUS_RANK[a.status] ?? 0) || b.created - a.created)[0];

  const periodEnd = current?.items.data[0]?.current_period_end ?? null;
  const endsAt = current ? (current.cancel_at ?? (current.cancel_at_period_end ? periodEnd : null)) : null;

  const doc: EntitlementDoc = lifetime
    ? {
        pro: true,
        plan: 'lifetime',
        status: 'lifetime',
        source: 'stripe',
        renewsAt: null,
        endsAt: null,
        trialEndsAt: null,
        subscriptionId: null,
        updatedAt: FieldValue.serverTimestamp(),
      }
    : {
        pro: Boolean(current),
        plan: current ? planOf(current) : null,
        status: current?.status ?? null,
        source: 'stripe',
        renewsAt: current && !endsAt ? ms(periodEnd) : null,
        endsAt: ms(endsAt),
        trialEndsAt: current?.status === 'trialing' ? ms(current.trial_end) : null,
        subscriptionId: current?.id ?? null,
        updatedAt: FieldValue.serverTimestamp(),
      };

  await db.collection(ENTITLEMENTS).doc(uid).set(doc);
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
