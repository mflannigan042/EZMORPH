import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { AGREEMENTS, PLAN_CONSENTS, db } from './config.js';
import { PRICES, isPeriod, isPlanId, type Period, type PlanId } from './plans.js';
import { isPlanConsentVersion, isSignUpVersion } from './saleRules.js';

/**
 * The sign-up box: 18 or older, and the Terms. With `accept` it saves the agreement; without, it only answers which
 * version this account last agreed to, so the app knows whether to ask.
 */
export const signUpAgreement = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');
  const ref = db.collection(AGREEMENTS).doc(uid);
  const accept = (request.data as { accept?: unknown } | null)?.accept;
  if (accept === undefined) return { version: ((await ref.get()).get('version') as string | undefined) ?? null };

  if (!isSignUpVersion(accept)) throw new HttpsError('invalid-argument', 'This page is out of date. Reload it and try again.');
  await db.runTransaction(async (tx) => {
    // The first yes to a version is the one that counts; signing in again doesn't move its date.
    if ((await tx.get(ref)).get('version') === accept) return;
    tx.set(ref, { version: accept, adult: true, agreedAt: FieldValue.serverTimestamp(), history: { [accept]: FieldValue.serverTimestamp() } }, { merge: true });
  });
  return { version: accept };
});

/** Stops a purchase by an account that never confirmed its age and agreed to the Terms. */
export async function requireSignUpAgreement(uid: string): Promise<void> {
  if ((await db.collection(AGREEMENTS).doc(uid).get()).exists) return;
  throw new HttpsError('failed-precondition', 'Confirm that you’re 18 or older and agree to the Terms first. Reload this page to see that step.');
}

/** Refuses a purchase from a page that didn't show today's renewal box. */
export function requirePlanConsent(version: unknown): asserts version is string {
  if (isPlanConsentVersion(version)) return;
  throw new HttpsError('invalid-argument', 'This page is out of date. Reload it to see the renewal terms, then try again.');
}

/**
 * Saves that someone ticked the renewal box, with what they agreed to: the plan, the price and the wording's version
 * (`src/lib/billing/copy.ts` holds the words; git keeps the old ones). Kept when the account is deleted, because the
 * law wants it for three years, or one year after the plan ends if that is longer.
 */
export async function savePlanConsent(uid: string, plan: PlanId, period: Period, version: unknown, platform: 'web' | 'android' | 'ios'): Promise<string> {
  requirePlanConsent(version);
  const ref = await db.collection(PLAN_CONSENTS).add({
    uid,
    plan,
    period,
    cents: PRICES[plan][period].cents,
    version,
    platform,
    agreedAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

/** The phone apps save the consent here, before the store's own purchase sheet opens. */
export const recordPlanConsent = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign in again to continue.');
  const { plan, period, consent, platform } = (request.data ?? {}) as Record<string, unknown>;
  if (!isPlanId(plan) || !isPeriod(period) || (platform !== 'android' && platform !== 'ios')) {
    throw new HttpsError('invalid-argument', 'Choose a plan first.');
  }
  await requireSignUpAgreement(uid);
  await savePlanConsent(uid, plan, period, consent, platform);
  return { saved: true };
});
