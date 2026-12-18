export type PlanId = 'monthly' | 'yearly' | 'lifetime';

/** Where a Pro purchase was made: Stripe on the web, Google Play on Android, the App Store on iPhone (release 2). */
export type BillingSource = 'stripe' | 'app_store' | 'play_store' | 'preview';

/**
 * The user's Pro access. On web this mirrors Firestore entitlements/{uid}, which only Cloud
 * Functions write (from verified Stripe and RevenueCat events). On phones it is built from the
 * RevenueCat `pro` entitlement, which the same Cloud Functions mirror into Firestore.
 * Times are milliseconds since the epoch.
 */
export type Entitlement = {
  pro: boolean;
  plan: PlanId | null;
  status: string | null;
  source: BillingSource | null;
  renewsAt: number | null;
  endsAt: number | null;
  trialEndsAt: number | null;
};

export const NO_ENTITLEMENT: Entitlement = {
  pro: false,
  plan: null,
  status: null,
  source: null,
  renewsAt: null,
  endsAt: null,
  trialEndsAt: null,
};

export interface BillingService {
  /** True when purchases are simulated (a development build with no RevenueCat key). Never true in a release build. */
  isPreview: boolean;
  /** Whether this platform can send the user to where this subscription is managed (Stripe portal, Google Play). */
  canManage: (entitlement: Entitlement) => boolean;
  /** Calls back with the user's entitlement now and on every change. Returns an unsubscribe function. */
  subscribe: (uid: string, onChange: (entitlement: Entitlement) => void) => () => void;
  /**
   * Starts a purchase. On web this leaves the app for Stripe Checkout and resolves 'redirected'.
   * On phones the store's own sheet opens: 'unlocked' once Pro is on, 'canceled' when the user
   * closed the sheet (not an error). Rejects with a BillingError when the store says no.
   */
  purchase: (plan: PlanId) => Promise<'redirected' | 'unlocked' | 'canceled'>;
  /** Opens the Stripe Customer Portal (web) or the Google Play subscriptions page (Android). */
  manage: () => Promise<void>;
  /**
   * Checks the account for a purchase it already owns (a new phone, a reinstall) and never charges.
   * Resolves 'restored' when the account has Pro and 'none' when it does not; rejects when the check
   * can't be made (offline).
   */
  restore: (uid: string) => Promise<'restored' | 'none'>;
}
