import { PLAN_IDS, isPeriod, isPlanId } from '../../constants/plans.ts';
import { NO_ENTITLEMENT, type Entitlement } from './types.ts';

/**
 * Reading Firestore `entitlements/{uid}`, which only Cloud Functions write. The web app listens to it; the phone apps
 * read it to find a plan bought on the website, which their store knows nothing about. Pure, so it can be tested.
 */
export function entitlementFromData(data: Record<string, unknown> | undefined | null): Entitlement {
  if (!data) return NO_ENTITLEMENT;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    pro: data.pro === true,
    // A plan name we no longer sell (an old test purchase) reads as no name; the app treats it as Pro.
    plan: isPlanId(data.plan) ? data.plan : null,
    // Documents written before yearly plans existed don't say; every plan was monthly then.
    period: isPeriod(data.period) ? data.period : null,
    status: typeof data.status === 'string' ? data.status : null,
    // Stripe wrote every document before Google Play existed, so a missing source means Stripe.
    source: data.source === 'play_store' || data.source === 'app_store' ? data.source : 'stripe',
    renewsAt: num(data.renewsAt),
    endsAt: num(data.endsAt),
  };
}

type RestValue = { booleanValue?: boolean; stringValue?: string; integerValue?: string; doubleValue?: number };

/** A document from Firestore's REST API as plain values. Only the kinds an entitlement holds. */
export function plainFields(body: { fields?: Record<string, RestValue> } | null): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(body?.fields ?? {}).map(([k, v]) => [
      k,
      v.booleanValue ?? v.stringValue ?? v.doubleValue ?? (v.integerValue === undefined ? null : Number(v.integerValue)),
    ]),
  );
}

const rank = (e: Entitlement) => (e.pro ? 1 + (e.plan ? PLAN_IDS.indexOf(e.plan) : 0) : 0);

/**
 * The plan a phone goes by, from what its store says (`null` when the store couldn't be asked) and what the server says.
 * The store is the authority on its own purchases, so the server's copy of one only counts when the store is silent.
 * With a plan in both places the higher one wins, and the store's on a tie, because the app can manage that one.
 */
export function combined(store: Entitlement | null, server: Entitlement | null): Entitlement {
  const other = server && (server.source === 'stripe' || !store) ? server : NO_ENTITLEMENT;
  const mine = store ?? NO_ENTITLEMENT;
  if (!mine.pro && !other.pro) return NO_ENTITLEMENT;
  return rank(other) > rank(mine) ? other : mine;
}
