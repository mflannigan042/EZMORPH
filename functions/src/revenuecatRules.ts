import { PRICE_LOOKUP_KEYS, type PlanId } from './plans.js';

/**
 * Pure rules for turning a RevenueCat subscriber into the `entitlements/{uid}` document, and for
 * deciding which store may overwrite which. No Firebase or network code lives here so it can be
 * unit-tested. The Cloud Functions in `revenuecat.ts` do the reading and writing.
 *
 * Access is decided by the RevenueCat entitlement named `pro`, never by product ID. Product IDs are
 * only used to label the plan in Settings.
 */

export const PRO_ENTITLEMENT = 'pro';

/** Where a Pro purchase was made. Written into `entitlements/{uid}.source`. */
export type EntitlementSource = 'stripe' | 'play_store' | 'app_store';

/** The fields of RevenueCat's REST API v1 `GET /subscribers/{id}` response that we read. */
export type RcSubscriber = {
  entitlements?: Record<
    string,
    {
      expires_date: string | null;
      grace_period_expires_date?: string | null;
      product_identifier: string;
    }
  >;
  subscriptions?: Record<
    string,
    {
      expires_date: string | null;
      period_type?: string;
      store?: string;
      unsubscribe_detected_at?: string | null;
      billing_issues_detected_at?: string | null;
    }
  >;
};

/** The document the app and the AI functions read. Same fields as the Stripe path writes. */
export type PlayEntitlement = {
  pro: boolean;
  plan: PlanId | null;
  status: string | null;
  source: EntitlementSource;
  renewsAt: number | null;
  endsAt: number | null;
  trialEndsAt: number | null;
  subscriptionId: string | null;
};

function time(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Labels a plan from a store product ID. Play reports subscriptions as `<subscription id>:<base plan id>`,
 * so only the start of the ID is compared with the plan keys (`ezmorph_monthly`, `ezmorph_yearly`, `ezmorph_lifetime`).
 * Returns null for an ID we don't know; that never affects access.
 */
export function planFromProductId(productId: string | null | undefined): PlanId | null {
  if (!productId) return null;
  const id = productId.toLowerCase();
  const match = (Object.keys(PRICE_LOOKUP_KEYS) as PlanId[]).find((plan) => id.startsWith(PRICE_LOOKUP_KEYS[plan]));
  return match ?? null;
}

const NO_PRO = (source: EntitlementSource): PlayEntitlement => ({
  pro: false,
  plan: null,
  status: null,
  source,
  renewsAt: null,
  endsAt: null,
  trialEndsAt: null,
  subscriptionId: null,
});

/**
 * Works out the user's access from RevenueCat's view of them. The entitlement list also holds expired
 * entitlements, so the dates are checked here. An entitlement with no expiry date is a one-time
 * purchase (Lifetime). Pro stays on during Google's grace period after a failed renewal.
 */
export function entitlementFromSubscriber(subscriber: RcSubscriber | null | undefined, now: number): PlayEntitlement {
  const ent = subscriber?.entitlements?.[PRO_ENTITLEMENT];
  const sub = ent ? subscriber?.subscriptions?.[ent.product_identifier] : undefined;
  // Apple purchases are for release 2; everything else RevenueCat reports (Play, promotional grants) is shown as Play.
  const source: EntitlementSource = sub?.store === 'app_store' ? 'app_store' : 'play_store';
  if (!ent) return NO_PRO(source);

  const expires = time(ent.expires_date);
  const grace = time(ent.grace_period_expires_date);
  const active = ent.expires_date === null || (expires !== null && expires > now) || (grace !== null && grace > now);
  if (!active) return NO_PRO(source);

  const plan = planFromProductId(ent.product_identifier);
  if (ent.expires_date === null) {
    return {
      pro: true,
      plan: plan ?? 'lifetime',
      status: 'lifetime',
      source,
      renewsAt: null,
      endsAt: null,
      trialEndsAt: null,
      subscriptionId: ent.product_identifier,
    };
  }

  const stopped = Boolean(sub?.unsubscribe_detected_at);
  const trial = sub?.period_type === 'trial';
  const billingIssue = Boolean(sub?.billing_issues_detected_at);
  return {
    pro: true,
    plan,
    status: billingIssue ? 'past_due' : trial ? 'trialing' : 'active',
    source,
    renewsAt: stopped ? null : expires,
    endsAt: stopped ? expires : null,
    trialEndsAt: trial ? expires : null,
    subscriptionId: ent.product_identifier,
  };
}

/**
 * Decides whether a store's result may replace what is already in `entitlements/{uid}`.
 * A store that finds no Pro may only take back Pro that it granted itself: a lapsed Play
 * subscription must not switch off a live web subscription, and the other way round.
 * A result that grants Pro always replaces the old document.
 */
export function shouldWriteEntitlement(
  existing: { pro?: unknown; source?: unknown } | null | undefined,
  incoming: { pro: boolean; source: EntitlementSource },
): boolean {
  if (incoming.pro) return true;
  if (!existing || existing.pro !== true) return true;
  return existing.source === incoming.source;
}

/**
 * The Firebase user IDs a RevenueCat webhook event is about. RevenueCat's own anonymous IDs
 * (`$RCAnonymousID:…`) belong to nobody in Firebase and are dropped.
 */
export function uidsFromEvent(event: unknown): string[] {
  const e = (event ?? {}) as Record<string, unknown>;
  const lists = [e.app_user_id, e.original_app_user_id, e.aliases, e.transferred_from, e.transferred_to];
  const ids = new Set<string>();
  for (const item of lists.flat()) {
    if (typeof item === 'string' && item && !item.startsWith('$RCAnonymousID')) ids.add(item);
  }
  return [...ids];
}

/**
 * What RevenueCat's "Delete Customer" answer means for account deletion. RevenueCat queues the deletion and
 * answers 200; a 404 means there is no such customer (a web-only user, or one already deleted), which is
 * the result we want. Anything else (a bad key, a rate limit, an outage) must stop the account deletion so
 * the person can try again, rather than leave their purchase record behind with nothing left to retry from.
 */
export function revenueCatDeleteOutcome(status: number): 'deleted' | 'absent' | 'failed' {
  if (status >= 200 && status < 300) return 'deleted';
  if (status === 404) return 'absent';
  return 'failed';
}
