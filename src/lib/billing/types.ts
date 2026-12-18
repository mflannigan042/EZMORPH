export type PlanId = 'monthly' | 'yearly' | 'lifetime';

/** Where a Pro purchase was made. Only Stripe (web) is live so far. */
export type BillingSource = 'stripe' | 'app_store' | 'play_store' | 'preview';

/**
 * The user's Pro access. On web this mirrors Firestore entitlements/{uid},
 * which only Cloud Functions write (from verified Stripe webhooks).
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
  /** True when purchases are simulated (no store or Stripe connected on this platform yet). */
  isPreview: boolean;
  /** Whether the user can manage a web subscription in the Stripe Customer Portal. */
  canManage: (entitlement: Entitlement) => boolean;
  /** Calls back with the user's entitlement now and on every change. Returns an unsubscribe function. */
  subscribe: (uid: string, onChange: (entitlement: Entitlement) => void) => () => void;
  /**
   * Starts a purchase. On web this leaves the app for Stripe Checkout and
   * resolves 'redirected'; in preview it resolves 'unlocked'.
   */
  purchase: (plan: PlanId) => Promise<'redirected' | 'unlocked'>;
  /** Opens the Stripe Customer Portal (web only). */
  manage: () => Promise<void>;
  /**
   * Checks the account for a purchase it already owns (a new phone, a reinstall) and never charges.
   * Resolves 'restored' when the account has Pro and 'none' when it does not; rejects when the check
   * can't be made (offline).
   */
  restore: (uid: string) => Promise<'restored' | 'none'>;
}

const MESSAGES: Record<string, string> = {
  'functions/unauthenticated': 'Please sign in again to continue.',
  'functions/failed-precondition': 'You already have EZMorph Pro on this account.',
  'functions/permission-denied': 'Checkout isn’t available from this web address.',
  'functions/unavailable': 'Can’t reach EZMorph right now. Check your connection and try again.',
  'functions/not-found': 'Checkout isn’t set up yet. Please try again later.',
};

/** Turns a Firebase Functions error into a short message for the paywall. */
export function billingErrorMessage(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? '';
  const message = (err as { message?: string } | null)?.message;
  if (code === 'functions/failed-precondition' && message && !message.includes('already')) return message;
  // The browser reports an unreachable or undeployed function as a bare "internal" error.
  if (code === 'functions/internal' && (!message || message === 'internal'))
    return 'Checkout isn’t available yet. Please try again in a little while.';
  if (code === 'functions/internal' && message) return message;
  return MESSAGES[code] ?? 'Something went wrong starting checkout. Please try again.';
}
