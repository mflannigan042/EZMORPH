/**
 * Keeps Stripe's test mode and live mode apart. A customer made in one doesn't exist in the other, so `billing/{uid}`
 * keeps one customer ID for each. No Firebase or network, so it can be tested directly.
 */

/** Is this secret (or restricted) key for real payments? */
export const isLiveKey = (key: string): boolean => /^(sk|rk)_live_/.test(key.trim());

/** The `billing/{uid}` field that holds the customer ID for this mode. The older field is the test one. */
export const customerField = (live: boolean): 'stripeLiveCustomerId' | 'stripeCustomerId' =>
  live ? 'stripeLiveCustomerId' : 'stripeCustomerId';
