/**
 * EZMorph's four plans: Free and three paid monthly plans. This file is the one place the app reads names,
 * prices and limits from. The server enforces the same numbers in `functions/src/plans.ts`; change both together.
 *
 * Pure TypeScript with no imports so the unit tests can run it directly.
 */

/** A paid plan. These ids are also the RevenueCat entitlement names, the Stripe lookup-key stems and the offering package ids. */
export type PlanId = 'pro' | 'ultimate' | 'max';
export type TierId = 'free' | PlanId;

export const PLAN_IDS: readonly PlanId[] = ['pro', 'ultimate', 'max'];

export type Tier = {
  id: TierId;
  name: string;
  /** Monthly price in US cents. 0 for Free. */
  priceCents: number;
  /** AI edits per calendar month (UTC). 0 means the AI tools are locked. */
  aiEditsPerMonth: number;
  /** AI edits that can run at the same moment. */
  concurrentEdits: number;
  /** One line that says what the plan is for. */
  tagline: string;
  /** What the plan adds, in the words shown on the plans screen. */
  perks: readonly string[];
};

export const TIERS: Record<TierId, Tier> = {
  free: {
    id: 'free',
    name: 'Free',
    priceCents: 0,
    aiEditsPerMonth: 0,
    concurrentEdits: 0,
    tagline: 'Core editing and batch resize',
    perks: [
      'Every size, crop, border, filter, font and sticker',
      'Batch resize and convert up to 50 photos',
      'Collage, and video resize on the web',
      'Photos are edited on your device',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceCents: 3999,
    aiEditsPerMonth: 60,
    concurrentEdits: 2,
    tagline: 'AI features, two at a time',
    perks: [
      'Everything in Free',
      'AI Expand, background removal, background swap, object removal and Enlarge',
      '60 AI edits a month',
      'Run 2 AI edits at the same time',
    ],
  },
  ultimate: {
    id: 'ultimate',
    name: 'Ultimate',
    priceCents: 5900,
    aiEditsPerMonth: 150,
    concurrentEdits: 4,
    tagline: 'More AI edits, four at a time',
    perks: ['Everything in Pro', '150 AI edits a month', 'Run 4 AI edits at the same time'],
  },
  max: {
    id: 'max',
    name: 'Max',
    priceCents: 25900,
    aiEditsPerMonth: 500,
    concurrentEdits: 8,
    tagline: 'The most AI edits, eight at a time',
    perks: ['Everything in Ultimate', '500 AI edits a month', 'Run 8 AI edits at the same time'],
  },
};

/** "$39.99", "$59" or "$0": whole dollars lose the cents, like the price on a store listing. */
export function formatPrice(priceCents: number): string {
  const dollars = priceCents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export const priceOf = (id: TierId): string => formatPrice(TIERS[id].priceCents);

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === 'string' && (PLAN_IDS as readonly string[]).includes(value);
}

/**
 * The plan someone is on. `pro` is the entitlement's flag, which means "has any paid plan". A paid person
 * whose plan name is missing or one we no longer sell (an old test purchase) is shown as Pro, the smallest paid plan.
 */
export function tierFor(entitlement: { pro: boolean; plan: string | null }): Tier {
  if (!entitlement.pro) return TIERS.free;
  return isPlanId(entitlement.plan) ? TIERS[entitlement.plan] : TIERS.pro;
}
