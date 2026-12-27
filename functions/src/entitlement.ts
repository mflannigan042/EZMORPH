import type Stripe from 'stripe';

import { PLAN_IDS, PRICE_LOOKUP_KEYS, type PlanId } from './plans.js';

/** Subscription statuses that still give access (past_due keeps access while Stripe retries the card). */
export const ACCESS_STATUSES = new Set<Stripe.Subscription.Status>(['active', 'past_due']);
const STATUS_RANK: Partial<Record<Stripe.Subscription.Status, number>> = { active: 2, past_due: 1 };
/** Higher plans win when someone somehow holds two subscriptions. */
const PLAN_RANK: Record<PlanId, number> = { pro: 1, ultimate: 2, max: 3 };

/**
 * What the app and the AI functions read from `entitlements/{uid}`.
 * `pro` is true when the person has ANY paid plan (the name is kept from when there was one plan);
 * `plan` says which one.
 */
export type Entitlement = {
  pro: boolean;
  plan: PlanId | null;
  status: string | null;
  source: 'stripe' | 'play_store' | 'app_store';
  renewsAt: number | null;
  endsAt: number | null;
  subscriptionId: string | null;
  /** Bought with real money. False for Stripe test mode, whose plans get no AI (see aiGuard.ts). */
  live: boolean;
};

export function planOf(sub: Stripe.Subscription): PlanId | null {
  const key = sub.items.data[0]?.price.lookup_key;
  return PLAN_IDS.find((id) => PRICE_LOOKUP_KEYS[id] === key) ?? null;
}

function ms(seconds: number | null | undefined): number | null {
  return seconds ? seconds * 1000 : null;
}

/** Works out what a customer is entitled to from their Stripe subscriptions. */
export function entitlementFrom(subs: Stripe.Subscription[]): Entitlement {
  const current = subs
    .filter((s) => ACCESS_STATUSES.has(s.status))
    .sort(
      (a, b) =>
        (STATUS_RANK[b.status] ?? 0) - (STATUS_RANK[a.status] ?? 0) ||
        (PLAN_RANK[planOf(b) ?? 'pro'] ?? 1) - (PLAN_RANK[planOf(a) ?? 'pro'] ?? 1) ||
        b.created - a.created,
    )[0];

  const periodEnd = current?.items.data[0]?.current_period_end ?? null;
  const endsAt = current ? (current.cancel_at ?? (current.cancel_at_period_end ? periodEnd : null)) : null;

  return {
    pro: Boolean(current),
    plan: current ? planOf(current) : null,
    status: current?.status ?? null,
    source: 'stripe',
    renewsAt: current && !endsAt ? ms(periodEnd) : null,
    endsAt: ms(endsAt),
    subscriptionId: current?.id ?? null,
    live: current?.livemode === true,
  };
}
