/**
 * EZMorph's paid plans. Free is not a plan: a signed-in person with no paid plan has no entitlement.
 * Keep the numbers in step with `src/constants/plans.ts` in the app (the app shows them; this file enforces them).
 */

export type Period = 'monthly' | 'yearly';

export const PERIODS: readonly Period[] = ['monthly', 'yearly'];

/**
 * What each plan costs in US cents, and the Stripe lookup key of its price. Prices are found by lookup key, so test and
 * live mode need no code changes, and the amount is compared with this before anyone is sent to pay (see `priceProblem`).
 */
export const PRICES = {
  pro: { monthly: { key: 'ezmorph_pro_monthly', cents: 1299 }, yearly: { key: 'ezmorph_pro_yearly', cents: 7999 } },
  max: { monthly: { key: 'ezmorph_max_monthly', cents: 2999 }, yearly: { key: 'ezmorph_max_yearly', cents: 19999 } },
} as const;

export type PlanId = keyof typeof PRICES;

export const PLAN_IDS = Object.keys(PRICES) as PlanId[];

export type PlanLimits = {
  /** AI edits a person can make in one calendar month (UTC). */
  aiEditsPerMonth: number;
  /** AI edits that may be running at the same moment. A guard against scripts, not something the plans promise. */
  concurrentEdits: number;
};

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  pro: { aiEditsPerMonth: 75, concurrentEdits: 2 },
  max: { aiEditsPerMonth: 200, concurrentEdits: 8 },
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PRICES, value);
}

export const isPeriod = (value: unknown): value is Period => value === 'monthly' || value === 'yearly';

/** Which plan and period a Stripe price is, by its lookup key. Null for a price we no longer sell. */
export function choiceForKey(key: string | null | undefined): { plan: PlanId; period: Period } | null {
  for (const plan of PLAN_IDS) for (const period of PERIODS) if (PRICES[plan][period].key === key) return { plan, period };
  return null;
}

/**
 * Why a Stripe price must not be sold as this plan, or null when it is right. The app shows its own prices, so a price
 * in Stripe that was never updated would charge something else than the person agreed to.
 */
export function priceProblem(
  price: { currency: string; unit_amount: number | null; recurring: { interval: string; interval_count: number } | null },
  plan: PlanId,
  period: Period,
): string | null {
  const { cents } = PRICES[plan][period];
  const every = period === 'yearly' ? 'year' : 'month';
  if (price.currency !== 'usd' || price.unit_amount !== cents) return `costs ${price.unit_amount} ${price.currency}, not ${cents} usd`;
  if (price.recurring?.interval !== every || price.recurring.interval_count !== 1) return `is not billed every ${every}`;
  return null;
}

/**
 * The limits of someone who has a paid plan. A plan name we no longer sell (an old test purchase of
 * `ultimate`, `monthly`, `yearly` or `lifetime`) or a missing one gets the Pro limits, the smallest paid plan.
 */
export function limitsFor(plan: string | null | undefined): PlanLimits {
  return isPlanId(plan) ? PLAN_LIMITS[plan] : PLAN_LIMITS.pro;
}
