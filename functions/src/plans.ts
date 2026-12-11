/** Prices are looked up by lookup key so test and live mode need no code changes. */
export const PRICE_LOOKUP_KEYS = {
  monthly: 'ezmorph_monthly',
  yearly: 'ezmorph_yearly',
  lifetime: 'ezmorph_lifetime',
} as const;

export type PlanId = keyof typeof PRICE_LOOKUP_KEYS;
