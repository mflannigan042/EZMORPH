import { timingSafeEqual } from 'node:crypto';

import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import * as logger from 'firebase-functions/logger';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';

import { BILLING, ENTITLEMENTS, REVENUECAT_API_KEY, REVENUECAT_WEBHOOK_AUTH, db } from './config.js';
import {
  entitlementFromSubscriber,
  revenueCatDeleteOutcome,
  shouldWriteEntitlement,
  uidsFromEvent,
  type PlayEntitlement,
  type RcSubscriber,
} from './revenuecatRules.js';

/**
 * Google Play purchases (through RevenueCat) keep Firestore `entitlements/{uid}` in step, the same
 * document the Stripe webhook writes, because the AI functions and the web app read it.
 *
 * As with Stripe, an event is only a nudge: we ask RevenueCat for the customer's current state and write
 * that, so replayed or out-of-order events cannot leave a wrong answer behind.
 *
 * RevenueCat's app user ID is the Firebase uid (the app calls Purchases.logIn(uid)).
 */

/** Seconds between two RevenueCat reads for the same user from the app. Webhooks are not limited. */
const APP_SYNC_COOLDOWN_MS = 5_000;

async function fetchSubscriber(uid: string): Promise<RcSubscriber> {
  const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
    headers: { authorization: `Bearer ${REVENUECAT_API_KEY.value()}`, 'content-type': 'application/json' },
  });
  if (!response.ok) throw new Error(`RevenueCat answered ${response.status}`);
  const body = (await response.json()) as { subscriber?: RcSubscriber };
  if (!body.subscriber) throw new Error('RevenueCat sent no subscriber');
  return body.subscriber;
}

/**
 * Permanently deletes the customer's RevenueCat record (purchase history and attributes) when the person
 * deletes their EZMorph account. This does not cancel a Google Play subscription; Play bills on its own and
 * the app tells people to cancel there. RevenueCat queues the deletion, so a later read of the same ID can
 * create an empty customer again: the webhook above ignores people with no Firebase account for that reason.
 * Throws when RevenueCat refuses or can't be reached, so `deleteAccount` stops and the person can retry.
 */
export async function deleteRevenueCatCustomer(uid: string): Promise<'deleted' | 'absent' | 'skipped'> {
  const key = REVENUECAT_API_KEY.value();
  if (!key) {
    // Not set up yet (nothing sold through RevenueCat), so there is no customer record to remove.
    logger.warn('REVENUECAT_API_KEY is empty; skipped deleting the RevenueCat customer', { uid });
    return 'skipped';
  }
  const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
  });
  const outcome = revenueCatDeleteOutcome(response.status);
  if (outcome === 'failed') throw new Error(`RevenueCat answered ${response.status}`);
  return outcome;
}

async function userExists(uid: string): Promise<boolean> {
  try {
    await getAuth().getUser(uid);
    return true;
  } catch (err) {
    if ((err as { code?: string }).code === 'auth/user-not-found') return false;
    throw err;
  }
}

/** Reads the user's purchases from RevenueCat and writes `entitlements/{uid}` (unless another store's Pro would be lost). */
async function syncFromRevenueCat(uid: string): Promise<PlayEntitlement> {
  const doc = entitlementFromSubscriber(await fetchSubscriber(uid), Date.now());
  const ref = db.collection(ENTITLEMENTS).doc(uid);
  if (!shouldWriteEntitlement((await ref.get()).data(), doc)) {
    logger.info('Kept the Pro access granted by another store', { uid });
    return doc;
  }
  await ref.set({ ...doc, updatedAt: FieldValue.serverTimestamp() });
  logger.info('Entitlement synced from RevenueCat', { uid, pro: doc.pro, plan: doc.plan, status: doc.status });
  return doc;
}

function sameSecret(given: string | undefined, expected: string): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * RevenueCat webhook. Set its URL and Authorization header value in the RevenueCat dashboard
 * (Project settings, Integrations, Webhooks). See docs/android-billing.md.
 */
export const revenuecatWebhook = onRequest(
  { secrets: [REVENUECAT_API_KEY, REVENUECAT_WEBHOOK_AUTH] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method not allowed');
      return;
    }
    if (!sameSecret(req.header('authorization'), REVENUECAT_WEBHOOK_AUTH.value())) {
      logger.warn('Rejected a RevenueCat webhook with a wrong Authorization header');
      res.status(401).send('Unauthorized');
      return;
    }

    const event = (req.body as { event?: { type?: string } } | undefined)?.event;
    if (!event) {
      res.status(400).send('Missing event');
      return;
    }

    try {
      // Only people who still have an EZMorph account are synced, so a renewal that arrives after
      // account deletion cannot bring the entitlement document back.
      for (const uid of uidsFromEvent(event)) {
        if (await userExists(uid)) await syncFromRevenueCat(uid);
        else logger.info('Ignoring a RevenueCat event for a user with no account', { type: event.type });
      }
      res.json({ received: true });
    } catch (err) {
      // A 500 makes RevenueCat retry the event later.
      logger.error('RevenueCat webhook failed', { type: event.type, err: String(err) });
      res.status(500).send('Webhook handler error');
    }
  },
);

/**
 * Called by the app right after a purchase or a restore, so the AI functions see Pro straight away
 * instead of waiting for the webhook. It trusts nothing from the app: it asks RevenueCat.
 */
export const syncPlayEntitlement = onCall({ secrets: [REVENUECAT_API_KEY] }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');

  const ref = db.collection(BILLING).doc(uid);
  const last = (await ref.get()).get('revenuecatSyncedAt') as number | undefined;
  if (last && Date.now() - last < APP_SYNC_COOLDOWN_MS) {
    const current = (await db.collection(ENTITLEMENTS).doc(uid).get()).get('pro') === true;
    return { pro: current };
  }
  await ref.set({ revenuecatSyncedAt: Date.now() }, { merge: true });

  try {
    const doc = await syncFromRevenueCat(uid);
    return { pro: doc.pro };
  } catch (err) {
    logger.error('Could not sync from RevenueCat', { uid, err: String(err) });
    throw new HttpsError('unavailable', 'Can’t confirm your purchase right now. Please try again in a minute.');
  }
});
