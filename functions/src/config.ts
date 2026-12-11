import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { defineSecret, defineString } from 'firebase-functions/params';
import Stripe from 'stripe';

setGlobalOptions({ region: 'us-central1', maxInstances: 10 });

initializeApp();
export const db = getFirestore();

/** Stripe secret key (sk_test_… or sk_live_…), stored in Cloud Secret Manager. */
export const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
/** Signing secret (whsec_…) of the Stripe webhook endpoint that calls `stripeWebhook`. */
export const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');

/**
 * Web origins that Checkout and the Customer Portal may send people back to.
 * A comma-separated list; set at deploy time (see functions/.env).
 */
export const WEB_ORIGINS = defineString('WEB_ORIGINS', {
  default:
    'http://localhost:8081,https://ezmorph.app,https://www.ezmorph.app,https://ezmorph-a56a4.web.app,https://ezmorph-a56a4.firebaseapp.com',
});

let client: Stripe | null = null;

/** Lazily creates the Stripe client so the secret is only read at request time. */
export function stripe(): Stripe {
  if (!client) client = new Stripe(STRIPE_SECRET_KEY.value());
  return client;
}

/** Prices are looked up by lookup key so test and live mode need no code changes. */
export const PRICE_LOOKUP_KEYS = {
  monthly: 'ezmorph_monthly',
  yearly: 'ezmorph_yearly',
  lifetime: 'ezmorph_lifetime',
} as const;

export type PlanId = keyof typeof PRICE_LOOKUP_KEYS;

export const TRIAL_DAYS = 3;

/**
 * Firestore layout
 * - entitlements/{uid}: what the app reads (the signed-in user can read their own).
 * - billing/{uid}: server-only Stripe customer link and lifetime purchase record.
 */
export const ENTITLEMENTS = 'entitlements';
export const BILLING = 'billing';
