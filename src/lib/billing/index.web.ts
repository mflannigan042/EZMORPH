import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, onSnapshot } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

import { FUNCTIONS_REGION, USE_EMULATORS, firebaseApp } from '@/lib/firebase-web';

import { BillingError } from './errors';
import { entitlementFromData } from './serverEntitlement';
import { NO_ENTITLEMENT, type BillingService, type PlanChoice } from './types';

export * from './errors';
export * from './types';

const db = getFirestore(firebaseApp);
const functions = getFunctions(firebaseApp, FUNCTIONS_REGION);
if (USE_EMULATORS) {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
}

const createCheckoutSession = httpsCallable<PlanChoice & { consent: string; returnUrl: string }, { url: string }>(
  functions,
  'createCheckoutSession',
);
const createPortalSession = httpsCallable<{ returnUrl: string; cancel?: boolean }, { url: string }>(functions, 'createPortalSession');
const checkoutMode = httpsCallable<void, { live: boolean }>(functions, 'checkoutMode');

async function openPortal(cancel: boolean) {
  const { data } = await createPortalSession({ returnUrl: `${window.location.origin}/settings`, cancel });
  window.location.assign(data.url);
}

/** Web purchases go through Stripe Checkout (Managed Payments) via Cloud Functions. */
export const billing: BillingService = {
  isPreview: false,

  isTestMode: () =>
    checkoutMode()
      .then(({ data }) => data.live === false)
      .catch(() => false),

  canManage: (e) => e.pro && e.source === 'stripe',

  // On the web a plan is changed in the Stripe Customer Portal (Change plan or card), never in the app.
  canChangePlan: () => false,

  async changePlan() {
    throw new BillingError('Use Change plan or card in Settings to change your plan.', 'not-available');
  },

  subscribe(uid, onChange) {
    return onSnapshot(
      doc(db, 'entitlements', uid),
      (snap) => onChange(entitlementFromData(snap.data())),
      () => onChange(NO_ENTITLEMENT),
    );
  },

  async purchase({ plan, period }, consent) {
    const returnUrl = `${window.location.origin}/paywall`;
    const { data } = await createCheckoutSession({ plan, period, consent, returnUrl });
    window.location.assign(data.url);
    return 'redirected';
  },

  manage: () => openPortal(false),
  cancel: () => openPortal(true),

  /** Web purchases live in Firestore, so restoring means asking the server again (not the cache). */
  async restore(uid) {
    const snap = await getDocFromServer(doc(db, 'entitlements', uid));
    return entitlementFromData(snap.data()).pro ? 'restored' : 'none';
  },
};
