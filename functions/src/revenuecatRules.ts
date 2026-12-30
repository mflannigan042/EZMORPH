import { type Period, type PlanId } from './plans.js';

/**
 * Pure rules for turning a RevenueCat subscriber into the `entitlements/{uid}` document, and for
 * deciding which store may overwrite which. No Firebase or network code lives here so it can be
 * unit-tested. The Cloud Functions in `revenuecat.ts` do the reading and writing.
 *
 * Access is decided by RevenueCat entitlements, never by product ID. There is one entitlement per paid plan
 * (`pro`, `max`); the Max products unlock both, so the person's plan is the highest entitlement that is active.
 * The product ID is read for one thing only, to show whether the plan is billed monthly or yearly.
 */

/** RevenueCat entitlement identifiers, highest plan first. They are the same words as the plan names. */
export const PLAN_ENTITLEMENTS: readonly PlanId[] = ['max', 'pro'];

/** Where a paid plan was bought. Written into `entitlements/{uid}.source`. */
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
      is_sandbox?: boolean;
      unsubscribe_detected_at?: string | null;
      billing_issues_detected_at?: string | null;
    }
  >;
};

/** The document the app and the AI functions read. Same fields as the Stripe path writes. */
export type PlayEntitlement = {
  pro: boolean;
  plan: PlanId | null;
  period: Period | null;
  status: string | null;
  source: EntitlementSource;
  renewsAt: number | null;
  endsAt: number | null;
  subscriptionId: string | null;
  /** Bought with real money. False for a store's test purchase, which gets no AI (see aiGuard.ts). */
  live: boolean;
};

function time(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : ms;
}

const NO_PLAN = (source: EntitlementSource): PlayEntitlement => ({
  pro: false,
  plan: null,
  period: null,
  status: null,
  source,
  renewsAt: null,
  endsAt: null,
  subscriptionId: null,
  live: false,
});

type RcEntitlement = NonNullable<RcSubscriber['entitlements']>[string];

/** An entitlement is on until its expiry date, or during Google's grace period after a failed renewal. */
function isActive(ent: RcEntitlement, now: number): boolean {
  const expires = time(ent.expires_date);
  const grace = time(ent.grace_period_expires_date);
  return ent.expires_date === null || (expires !== null && expires > now) || (grace !== null && grace > now);
}

/**
 * Works out the user's plan from RevenueCat's view of them. The entitlement list also holds expired
 * entitlements, so the dates are checked here. The plan is the highest active entitlement. `pro` in the
 * result means "has a paid plan" (the field keeps its old name); `plan` says which. An entitlement with
 * no expiry date (a promotional grant from the RevenueCat dashboard) is treated as active with no dates.
 */
export function entitlementFromSubscriber(subscriber: RcSubscriber | null | undefined, now: number): PlayEntitlement {
  const owned = PLAN_ENTITLEMENTS.flatMap((plan) => {
    const ent = subscriber?.entitlements?.[plan];
    return ent ? [{ plan, ent }] : [];
  });
  const sourceOf = (ent: RcEntitlement): EntitlementSource =>
    // Apple purchases are for release 2; everything else RevenueCat reports (Play, promotional grants) is shown as Play.
    subscriber?.subscriptions?.[ent.product_identifier]?.store === 'app_store' ? 'app_store' : 'play_store';

  const current = owned.find(({ ent }) => isActive(ent, now));
  if (!current) return NO_PLAN(owned[0] ? sourceOf(owned[0].ent) : 'play_store');

  const { plan, ent } = current;
  const sub = subscriber?.subscriptions?.[ent.product_identifier];
  const source = sourceOf(ent);
  // Without a matching purchase, one test purchase anywhere on the account is enough to call it a test.
  const live = !(sub ? [sub] : Object.values(subscriber?.subscriptions ?? {})).some((s) => s.is_sandbox === true);
  if (ent.expires_date === null) {
    return { pro: true, plan, period: null, status: 'active', source, renewsAt: null, endsAt: null, subscriptionId: ent.product_identifier, live };
  }

  const expires = time(ent.expires_date);
  const stopped = Boolean(sub?.unsubscribe_detected_at);
  const billingIssue = Boolean(sub?.billing_issues_detected_at);
  return {
    pro: true,
    plan,
    period: /year|annual/i.test(ent.product_identifier) ? 'yearly' : 'monthly',
    status: billingIssue ? 'past_due' : 'active',
    source,
    renewsAt: stopped ? null : expires,
    endsAt: stopped ? expires : null,
    subscriptionId: ent.product_identifier,
    live,
  };
}

/**
 * Decides whether a store's result may replace what is already in `entitlements/{uid}`.
 * A store that finds no paid plan may only take back a plan that it granted itself: a lapsed Play
 * subscription must not switch off a live web subscription, and the other way round.
 * A result that grants a plan always replaces the old document.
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
