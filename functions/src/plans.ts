/**
 * EZMorph's paid plans. Free is not a plan: a signed-in person with no paid plan has no entitlement.
 * Keep the numbers in step with `src/constants/plans.ts` in the app (the app shows them; this file enforces them).
 */

/** Prices are looked up by lookup key so test and live mode need no code changes. All plans are monthly. */
export const PRICE_LOOKUP_KEYS = {
  pro: 'ezmorph_pro_monthly',
  ultimate: 'ezmorph_ultimate_monthly',
  max: 'ezmorph_max_monthly',
} as const;

export type PlanId = keyof typeof PRICE_LOOKUP_KEYS;

export const PLAN_IDS = Object.keys(PRICE_LOOKUP_KEYS) as PlanId[];

export type PlanLimits = {
  /** AI edits a person can make in one calendar month (UTC). */
  aiEditsPerMonth: number;
  /** AI edits that may be running at the same moment. */
  concurrentEdits: number;
};

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  pro: { aiEditsPerMonth: 60, concurrentEdits: 2 },
  ultimate: { aiEditsPerMonth: 150, concurrentEdits: 4 },
  max: { aiEditsPerMonth: 500, concurrentEdits: 8 },
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PRICE_LOOKUP_KEYS, value);
}

/**
 * The limits of someone who has a paid plan. A plan name we no longer sell (an old test purchase of
 * `monthly`, `yearly` or `lifetime`) or a missing one gets the Pro limits, the smallest paid plan.
 */
export function limitsFor(plan: string | null | undefined): PlanLimits {
  return isPlanId(plan) ? PLAN_LIMITS[plan] : PLAN_LIMITS.pro;
}
