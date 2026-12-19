import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, onSnapshot } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

import { isPlanId } from '@/constants/plans';
import { FUNCTIONS_REGION, USE_EMULATORS, firebaseApp } from '@/lib/firebase-web';

import { BillingError } from './errors';
import { NO_ENTITLEMENT, type BillingService, type Entitlement, type PlanId } from './types';

export * from './errors';
export * from './types';

const db = getFirestore(firebaseApp);
const functions = getFunctions(firebaseApp, FUNCTIONS_REGION);
if (USE_EMULATORS) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}

const createCheckoutSession = httpsCallable<{ plan: PlanId; returnUrl: string }, { url: string }>(
  functions,
  'createCheckoutSession',
);
const createPortalSession = httpsCallable<{ returnUrl: string }, { url: string }>(functions, 'createPortalSession');

function toEntitlement(data: Record<string, unknown> | undefined): Entitlement {
  if (!data) return NO_ENTITLEMENT;
  const num = (v: unknown) => (typeof v === 'number' ? v : null);
  return {
    pro: data.pro === true,
    // A plan name we no longer sell (an old test purchase) reads as no name; the app treats it as Pro.
    plan: isPlanId(data.plan) ? data.plan : null,
    status: (data.status as string | null) ?? null,
    // Stripe wrote every document before Google Play existed, so a missing source means Stripe.
    source: data.source === 'play_store' || data.source === 'app_store' ? data.source : 'stripe',
    renewsAt: num(data.renewsAt),
    endsAt: num(data.endsAt),
  };
}

/** Web purchases go through Stripe Checkout (Managed Payments) via Cloud Functions. */
export const billing: BillingService = {
  isPreview: false,

  canManage: (e) => e.pro && e.source === 'stripe',

  // On the web a plan is changed in the Stripe Customer Portal (Manage subscription), never in the app.
  canChangePlan: () => false,

  async changePlan() {
    throw new BillingError('Use Manage subscription to change your plan.', 'not-available');
  },

  subscribe(uid, onChange) {
    return onSnapshot(
      doc(db, 'entitlements', uid),
      (snap) => onChange(toEntitlement(snap.data())),
      () => onChange(NO_ENTITLEMENT),
    );
  },

  async purchase(plan) {
    const returnUrl = `${window.location.origin}/paywall`;
    const { data } = await createCheckoutSession({ plan, returnUrl });
    window.location.assign(data.url);
    return 'redirected';
  },

  async manage() {
    const returnUrl = `${window.location.origin}/settings`;
    const { data } = await createPortalSession({ returnUrl });
    window.location.assign(data.url);
  },

  /** Web purchases live in Firestore, so restoring means asking the server again (not the cache). */
  async restore(uid) {
    const snap = await getDocFromServer(doc(db, 'entitlements', uid));
    return toEntitlement(snap.data()).pro ? 'restored' : 'none';
  },
};
