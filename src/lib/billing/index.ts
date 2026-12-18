import { NO_ENTITLEMENT, type BillingService, type Entitlement } from './types';

export * from './types';

/**
 * iOS and Android: PREVIEW STUB until RevenueCat is connected (it needs the
 * App Store and Google Play accounts). Purchases unlock Pro in memory only,
 * without charging. Apple and Google require their own in-app purchases on
 * phones, so this will never call Stripe.
 */
let current: Entitlement = NO_ENTITLEMENT;
const listeners = new Set<(e: Entitlement) => void>();

export const billing: BillingService = {
  isPreview: true,

  canManage: () => false,

  subscribe(_uid, onChange) {
    current = NO_ENTITLEMENT;
    listeners.add(onChange);
    onChange(current);
    return () => listeners.delete(onChange);
  },

  async purchase(plan) {
    // TODO(revenuecat): purchase the matching package and read the `pro` entitlement.
    current = { ...NO_ENTITLEMENT, pro: true, plan, status: 'preview', source: 'preview' };
    listeners.forEach((l) => l(current));
    return 'unlocked';
  },

  async manage() {
    // Store subscriptions are managed in the App Store or Google Play settings.
  },

  async restore() {
    // TODO(revenuecat): Purchases.restorePurchases(), then make sure Firestore entitlements/{uid} matches.
    // Until then there is no store to ask, so this only reports what this session already has. It must
    // never unlock Pro itself: restoring is not buying.
    return current.pro ? 'restored' : 'none';
  },
};
