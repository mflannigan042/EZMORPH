/** Rules about when and to whom a website plan may be sold. No Firebase or network, so they can be tested directly. */

/** Versions of the box above the buy button that the server accepts. The newest is the app's PLAN_CONSENT_VERSION. */
const PLAN_CONSENT_VERSIONS: readonly string[] = ['2026-12-31'];
/** Versions of the sign-up box that the server accepts. The newest is the app's SIGN_UP_VERSION. */
const SIGN_UP_VERSIONS: readonly string[] = ['2026-12-31'];

export const isPlanConsentVersion = (v: unknown): v is string => typeof v === 'string' && PLAN_CONSENT_VERSIONS.includes(v);
export const isSignUpVersion = (v: unknown): v is string => typeof v === 'string' && SIGN_UP_VERSIONS.includes(v);

/**
 * What is still missing before a plan may be sold for real money. Test purchases are never held back. Each item is
 * something the law or our own Terms need at the first sale, so forgetting one stops sales instead of breaking a promise.
 */
export function saleBlockers(live: boolean, ready: { emails: boolean; address: boolean; termsBox: boolean }): string[] {
  if (!live) return [];
  const missing: string[] = [];
  if (!ready.emails) missing.push('RESEND_API_KEY (confirmation and reminder emails)');
  if (!ready.address) missing.push('SELLER_ADDRESS in seller.ts');
  if (!ready.termsBox) missing.push('STRIPE_TERMS_BOX=on');
  return missing;
}

/**
 * Plans are sold in the United States only. Stripe Checkout can't hide other countries, so the billing country is checked
 * after payment. An unknown country is not refused: a missing field must not cancel an American customer's plan.
 */
export const isForeignSale = (country: string | null | undefined): boolean => Boolean(country) && country !== 'US';

/** Marks a subscription we canceled because of its country, in Stripe's metadata, so every later sync knows why. */
export const REFUSED_COUNTRY = 'refused_country';
