import type { Period, PlanChoice, PlanId } from '../../constants/plans.ts';

export type { Period, PlanChoice, PlanId };

/** Where a paid plan was bought: Stripe on the web, Google Play on Android, the App Store on iPhone (release 2). */
export type BillingSource = 'stripe' | 'app_store' | 'play_store' | 'preview';

/**
 * The user's paid plan. `pro` is true when they have ANY paid plan (Pro or Max; the name is kept from when there
 * was one plan), `plan` says which and `period` how it is billed (null when nobody said, for example a grant). On web this mirrors Firestore entitlements/{uid}, which only
 * Cloud Functions write (from verified Stripe and RevenueCat events). On phones it is built from the RevenueCat
 * entitlements (`pro`, `max`), which the same Cloud Functions mirror into Firestore.
 * Free accounts have `pro: false`. Times are milliseconds since the epoch.
 */
export type Entitlement = {
  pro: boolean;
  plan: PlanId | null;
  period: Period | null;
  status: string | null;
  source: BillingSource | null;
  renewsAt: number | null;
  endsAt: number | null;
};

export const NO_ENTITLEMENT: Entitlement = {
  pro: false,
  plan: null,
  period: null,
  status: null,
  source: null,
  renewsAt: null,
  endsAt: null,
};

export interface BillingService {
  /** True when purchases are simulated (a development build with no RevenueCat key). Never true in a release build. */
  isPreview: boolean;
  /** True when checkout runs in Stripe's test mode (web only). False on phones, and when the server can't say. */
  isTestMode: () => Promise<boolean>;
  /** Whether this platform can send the user to where this subscription is managed (Stripe portal, Google Play). */
  canManage: (entitlement: Entitlement) => boolean;
  /** Whether this device can move the user between paid plans inside the app (Android, a renewing Google Play plan). */
  canChangePlan: (entitlement: Entitlement) => boolean;
  /** Calls back with the user's entitlement now and on every change. Returns an unsubscribe function. */
  subscribe: (uid: string, onChange: (entitlement: Entitlement) => void) => () => void;
  /**
   * Starts a purchase. `consent` is the version of the renewal box the person ticked, which the server saves first. On web this leaves the app for Stripe Checkout and resolves 'redirected'.
   * On phones the store's own sheet opens: 'unlocked' once the plan is on, 'canceled' when the user
   * closed the sheet (not an error). Rejects with a BillingError when the store says no.
   */
  purchase: (choice: PlanChoice, consent: string) => Promise<'redirected' | 'unlocked' | 'canceled'>;
  /**
   * Moves a paid user to another plan through Google Play, billed as often as the plan they have. 'changed': the new plan is on now (an upgrade, the
   * difference is charged). 'scheduled': a downgrade that starts when the current period ends. 'canceled': the user
   * closed the store's sheet. Rejects with a BillingError when the store says no.
   */
  changePlan: (plan: PlanId) => Promise<'changed' | 'scheduled' | 'canceled'>;
  /** Opens the Stripe Customer Portal (web) or the Google Play subscriptions page (Android). */
  manage: () => Promise<void>;
  /** Opens the page that cancels the plan: straight to it in the Stripe portal (web), or the Google Play subscriptions page. */
  cancel: () => Promise<void>;
  /**
   * Checks the account for a purchase it already owns (a new phone, a reinstall) and never charges.
   * Resolves 'restored' when the account has a paid plan and 'none' when it does not; rejects when the check
   * can't be made (offline).
   */
  restore: (uid: string) => Promise<'restored' | 'none'>;
}
