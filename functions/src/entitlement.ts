import type Stripe from 'stripe';

import { PRICE_LOOKUP_KEYS, type PlanId } from './plans.js';

/** Subscription statuses that still give Pro access (past_due keeps access while Stripe retries the card). */
export const ACCESS_STATUSES = new Set<Stripe.Subscription.Status>(['active', 'trialing', 'past_due']);
const STATUS_RANK: Partial<Record<Stripe.Subscription.Status, number>> = { active: 3, trialing: 2, past_due: 1 };

export type Entitlement = {
  pro: boolean;
  plan: PlanId | null;
  status: string | null;
  source: 'stripe' | 'play_store' | 'app_store';
  renewsAt: number | null;
  endsAt: number | null;
  trialEndsAt: number | null;
  subscriptionId: string | null;
};

function planOf(sub: Stripe.Subscription): PlanId | null {
  const key = sub.items.data[0]?.price.lookup_key;
  const match = (Object.keys(PRICE_LOOKUP_KEYS) as PlanId[]).find((id) => PRICE_LOOKUP_KEYS[id] === key);
  return match ?? null;
}

function ms(seconds: number | null | undefined): number | null {
  return seconds ? seconds * 1000 : null;
}

/** Works out what a customer is entitled to from their Stripe subscriptions and Lifetime purchase. */
export function entitlementFrom(subs: Stripe.Subscription[], lifetime: boolean): Entitlement {
  if (lifetime) {
    return {
      pro: true,
      plan: 'lifetime',
      status: 'lifetime',
      source: 'stripe',
      renewsAt: null,
      endsAt: null,
      trialEndsAt: null,
      subscriptionId: null,
    };
  }

  const current = subs
    .filter((s) => ACCESS_STATUSES.has(s.status))
    .sort((a, b) => (STATUS_RANK[b.status] ?? 0) - (STATUS_RANK[a.status] ?? 0) || b.created - a.created)[0];

  const periodEnd = current?.items.data[0]?.current_period_end ?? null;
  const endsAt = current ? (current.cancel_at ?? (current.cancel_at_period_end ? periodEnd : null)) : null;

  return {
    pro: Boolean(current),
    plan: current ? planOf(current) : null,
    status: current?.status ?? null,
    source: 'stripe',
    renewsAt: current && !endsAt ? ms(periodEnd) : null,
    endsAt: ms(endsAt),
    trialEndsAt: current?.status === 'trialing' ? ms(current.trial_end) : null,
    subscriptionId: current?.id ?? null,
  };
}
