import { PLAN_IDS } from '../../constants/plans.ts';
import { NO_ENTITLEMENT, type BillingSource, type Entitlement, type PlanId } from './types.ts';

/**
 * Turns RevenueCat's CustomerInfo into the app's Entitlement. Kept free of the SDK so it can be
 * unit-tested; the structural types below list only the fields that are read.
 *
 * Access comes from RevenueCat entitlements, never from a product ID. There is one entitlement per paid plan
 * (`pro`, `ultimate`, `max`): the Max product unlocks all three, Ultimate unlocks `ultimate` and `pro`, Pro unlocks
 * `pro`. The plan is the highest active one.
 */

/** RevenueCat entitlement ids, highest plan first. They are the same words as the plan ids. */
export const PLAN_ENTITLEMENTS: readonly PlanId[] = [...PLAN_IDS].reverse();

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

function sourceOf(store: string): BillingSource {
  return store === 'APP_STORE' || store === 'MAC_APP_STORE' ? 'app_store' : 'play_store';
}

export function entitlementFromCustomerInfo(info: CustomerInfoLike | null | undefined): Entitlement {
  const plan = PLAN_ENTITLEMENTS.find((id) => info?.entitlements.active[id]);
  const held = plan ? info?.entitlements.active[plan] : undefined;
  if (!plan || !held) return NO_ENTITLEMENT;

  const source = sourceOf(held.store);
  if (held.expirationDateMillis === null) {
    // No expiry date: a promotional grant from the RevenueCat dashboard. Active, with no dates to show.
    return { pro: true, plan, status: 'active', source, renewsAt: null, endsAt: null };
  }
  return {
    pro: true,
    plan,
    status: held.billingIssueDetectedAtMillis ? 'past_due' : 'active',
    source,
    renewsAt: held.willRenew ? held.expirationDateMillis : null,
    endsAt: held.willRenew ? null : held.expirationDateMillis,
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

/**
 * Moving between two paid plans: `upgrade` charges the difference now and keeps the renewal date; `downgrade`
 * waits for the current month to end. Plans are ranked by their order in PLAN_IDS (Pro, Ultimate, Max).
 */
export function changeKind(from: PlanId, to: PlanId): 'upgrade' | 'downgrade' | 'same' {
  const a = PLAN_IDS.indexOf(from);
  const b = PLAN_IDS.indexOf(to);
  return b > a ? 'upgrade' : b < a ? 'downgrade' : 'same';
}

/**
 * The Google Play subscription the user holds now, for a plan change. Play wants the subscription id, not the
 * `subscription:basePlan` form RevenueCat reports, so anything after the first colon is dropped.
 */
export function currentProductId(info: Pick<CustomerInfoLike, 'entitlements'> | null | undefined): string | null {
  const plan = PLAN_ENTITLEMENTS.find((id) => info?.entitlements.active[id]);
  const id = plan ? info?.entitlements.active[plan]?.productIdentifier : undefined;
  return id ? id.split(':')[0] : null;
}
