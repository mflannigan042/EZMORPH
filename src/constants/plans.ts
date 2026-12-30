/**
 * EZMorph's three plans: Free, Pro and Max. A paid plan is billed monthly or yearly. This file is the one place the app
 * reads names, prices and limits from. The server holds the same prices and AI limits in `functions/src/plans.ts`;
 * change both together.
 *
 * Pure TypeScript with no imports so the unit tests can run it directly.
 */

/** A paid plan. These ids are also the RevenueCat entitlement names and the stems of the Stripe lookup keys. */
export type PlanId = 'pro' | 'max';
export type TierId = 'free' | PlanId;
/** How often a paid plan is billed. */
export type Period = 'monthly' | 'yearly';

export const PLAN_IDS: readonly PlanId[] = ['pro', 'max'];
export const PERIODS: readonly Period[] = ['monthly', 'yearly'];

export type Tier = {
  id: TierId;
  name: string;
  /** Price in US cents for each way of paying. 0 for Free. */
  priceCents: Record<Period, number>;
  /** AI edits per calendar month (UTC). 0 means the AI tools are locked. */
  aiEditsPerMonth: number;
  /** Photos in one batch. */
  batchPhotos: number;
  /** One line that says what the plan is for. */
  tagline: string;
  /** What the plan adds, in the words shown on the plans screen. */
  perks: readonly string[];
};

export const TIERS: Record<TierId, Tier> = {
  free: {
    id: 'free',
    name: 'Free',
    priceCents: { monthly: 0, yearly: 0 },
    aiEditsPerMonth: 0,
    batchPhotos: 10,
    tagline: 'Core editing and small batches',
    perks: [
      'Every size, crop, shape, font and sticker',
      '10 filters, every line border and 8 themed borders',
      'Resize and convert up to 10 photos at once',
      'Save as many photos as you like, with no watermark',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceCents: { monthly: 1299, yearly: 7999 },
    aiEditsPerMonth: 75,
    batchPhotos: 50,
    tagline: 'AI tools, every filter and border',
    perks: [
      '75 AI edits a month: AI Expand, Swap background, Remove background, Remove object and Upscale',
      'All 22 filters and all 33 themed borders',
      'Batches of up to 50 photos',
    ],
  },
  max: {
    id: 'max',
    name: 'Max',
    priceCents: { monthly: 2999, yearly: 19999 },
    aiEditsPerMonth: 200,
    batchPhotos: 50,
    tagline: 'For heavy AI use',
    perks: ['Everything in Pro', '200 AI edits a month'],
  },
};

/** "$39.99", "$59" or "$0": whole dollars lose the cents, like the price on a store listing. */
export function formatPrice(priceCents: number): string {
  const dollars = priceCents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export const priceOf = (id: TierId, period: Period = 'monthly'): string => formatPrice(TIERS[id].priceCents[period]);

/** "month" or "year", for "$12.99 a month" and "$12.99 / month". */
export const unitOf = (period: Period): 'month' | 'year' => (period === 'yearly' ? 'year' : 'month');

/** What a yearly plan comes to per month, rounded to the nearest cent: "$6.67". */
export const yearlyPerMonth = (id: PlanId): string => formatPrice(Math.round(TIERS[id].priceCents.yearly / 12));

/** How much less a year costs than twelve months, in whole percent. Rounded down, so it never promises too much. */
export function yearlySaving(id: PlanId): number {
  const { monthly, yearly } = TIERS[id].priceCents;
  return Math.floor(100 * (1 - yearly / (12 * monthly)));
}

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && (PLAN_IDS as readonly string[]).includes(value);
}

export const isPeriod = (value: unknown): value is Period => value === 'monthly' || value === 'yearly';

/** A paid plan and how it is billed. */
export type PlanChoice = { plan: PlanId; period: Period };

/** One word for a choice: `pro`, `pro_yearly`, `max` or `max_yearly`. Also the RevenueCat package ids. */
export const choiceId = ({ plan, period }: PlanChoice): string => (period === 'yearly' ? `${plan}_yearly` : plan);

export function parseChoice(id: unknown): PlanChoice | null {
  for (const plan of PLAN_IDS) for (const period of PERIODS) if (id === choiceId({ plan, period })) return { plan, period };
  return null;
}

/**
 * The plan someone is on. `pro` is the entitlement's flag, which means "has any paid plan". A paid person
 * whose plan name is missing or one we no longer sell (an old test purchase) is shown as Pro, the smallest paid plan.
 */
export function tierFor(entitlement: { pro: boolean; plan: string | null }): Tier {
  if (!entitlement.pro) return TIERS.free;
  return isPlanId(entitlement.plan) ? TIERS[entitlement.plan] : TIERS.pro;
}
