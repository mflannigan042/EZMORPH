import { NO_ENTITLEMENT, type BillingSource, type Entitlement, type PlanId } from './types.ts';

/**
 * Turns RevenueCat's CustomerInfo into the app's Entitlement. Kept free of the SDK so it can be
 * unit-tested; the structural types below list only the fields that are read.
 *
 * Access comes from the RevenueCat entitlement named `pro`, never from a product ID. The product ID
 * is only used to label the plan.
 */
export const PRO_ENTITLEMENT = 'pro';

export type EntitlementInfoLike = {
  productIdentifier: string;
  periodType: string;
  willRenew: boolean;
  store: string;
  expirationDateMillis: number | null;
  billingIssueDetectedAtMillis: number | null;
};

export type CustomerInfoLike = {
  entitlements: { active: Record<string, EntitlementInfoLike | undefined> };
  managementURL: string | null;
};

/** Plan keys shared with the Stripe prices and the Play product IDs (`ezmorph_monthly:monthly-base` counts as monthly). */
const PLAN_KEYS: Record<PlanId, string> = {
  monthly: 'ezmorph_monthly',
  yearly: 'ezmorph_yearly',
  lifetime: 'ezmorph_lifetime',
};

export function planFromProductId(productId: string | null | undefined): PlanId | null {
  if (!productId) return null;
  const id = productId.toLowerCase();
  return (Object.keys(PLAN_KEYS) as PlanId[]).find((plan) => id.startsWith(PLAN_KEYS[plan])) ?? null;
}

function sourceOf(store: string): BillingSource {
  return store === 'APP_STORE' || store === 'MAC_APP_STORE' ? 'app_store' : 'play_store';
}

export function entitlementFromCustomerInfo(info: CustomerInfoLike | null | undefined): Entitlement {
  const pro = info?.entitlements.active[PRO_ENTITLEMENT];
  if (!pro) return NO_ENTITLEMENT;

  const plan = planFromProductId(pro.productIdentifier);
  const source = sourceOf(pro.store);
  if (pro.expirationDateMillis === null) {
    // No expiry date: a one-time purchase.
    return { pro: true, plan: plan ?? 'lifetime', status: 'lifetime', source, renewsAt: null, endsAt: null, trialEndsAt: null };
  }

  const trial = pro.periodType === 'TRIAL';
  const ends = pro.willRenew ? null : pro.expirationDateMillis;
  return {
    pro: true,
    plan,
    status: pro.billingIssueDetectedAtMillis ? 'past_due' : trial ? 'trialing' : 'active',
    source,
    renewsAt: pro.willRenew ? pro.expirationDateMillis : null,
    endsAt: ends,
    trialEndsAt: trial ? pro.expirationDateMillis : null,
  };
}

/** Where to send the user to cancel or change this subscription: RevenueCat's link, else the store's own subscriptions page. */
export function managementUrl(
  info: Pick<CustomerInfoLike, 'managementURL'> | null | undefined,
  platform: 'ios' | 'android' = 'android',
): string {
  if (info?.managementURL) return info.managementURL;
  return platform === 'ios'
    ? 'https://apps.apple.com/account/subscriptions'
    : 'https://play.google.com/store/account/subscriptions?package=com.ezmorph.app';
}
