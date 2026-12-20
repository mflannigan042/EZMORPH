import { Linking, Platform } from 'react-native';
import Purchases, {
  PURCHASES_ERROR_CODE,
  STORE_REPLACEMENT_MODE,
  type CustomerInfo,
  type PurchasesError,
  type PurchasesPackage,
} from 'react-native-purchases';

import { callFunction } from '@/lib/account';
import { reportError } from '@/lib/monitoring';

import { changeKind, currentProductId, entitlementFromCustomerInfo, managementUrl } from './customerInfo';
import { BillingError } from './errors';
import { NO_ENTITLEMENT, type BillingService, type Entitlement, type PlanId } from './types';

export * from './errors';
export * from './types';

/**
 * iOS and Android: purchases go through RevenueCat (Google Play Billing on Android; the App Store
 * on iPhone once the Apple account exists, release 2). RevenueCat's customer ID is the Firebase uid.
 *
 * - Access is the RevenueCat entitlements `pro`, `ultimate` and `max` (the plan is the highest active one). The app never looks at product IDs.
 * - The same entitlement reaches Firestore `entitlements/{uid}` through the `revenuecatWebhook`
 *   Cloud Function, and `syncPlayEntitlement` is called after a purchase or restore so the AI
 *   functions see it straight away.
 * - With no RevenueCat key, a release build can't sell anything. Only a development build
 *   (`__DEV__`) falls back to a PREVIEW unlock that is never charged, so the stub can't ship.
 */
const API_KEY = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
const LIVE = Boolean(API_KEY);
const PREVIEW = !LIVE && __DEV__;
const STORE_NAME = Platform.OS === 'ios' ? 'the App Store' : 'Google Play';

/**
 * The RevenueCat package for each plan: a custom package in the current offering whose identifier is the plan id
 * (set up in the RevenueCat dashboard, see docs/android-billing.md).
 */
const packageFor = (offering: { availablePackages: PurchasesPackage[] } | null | undefined, plan: PlanId) =>
  offering?.availablePackages.find((p) => p.identifier === plan);

const listeners = new Set<(e: Entitlement) => void>();
let current: Entitlement = NO_ENTITLEMENT;
let latestInfo: CustomerInfo | null = null;
let configured = false;

function publish(info: CustomerInfo): Entitlement {
  latestInfo = info;
  current = entitlementFromCustomerInfo(info);
  listeners.forEach((l) => l(current));
  return current;
}

/** Points RevenueCat at this Firebase user (configuring the SDK the first time) and returns their purchases. */
async function identify(uid: string): Promise<CustomerInfo> {
  if (!configured) {
    Purchases.configure({ apiKey: API_KEY as string, appUserID: uid });
    configured = true;
    return Purchases.getCustomerInfo();
  }
  if ((await Purchases.getAppUserID()) !== uid) return (await Purchases.logIn(uid)).customerInfo;
  return Purchases.getCustomerInfo();
}

/**
 * Tells the server to read this user's purchases from RevenueCat so Firestore matches. The webhook does
 * the same on its own, so a failure here (offline, not deployed yet) is not shown to the user.
 */
async function syncServer(): Promise<void> {
  try {
    await callFunction('syncPlayEntitlement', {}, 'Purchases aren’t set up on the server yet.');
  } catch {
    // The webhook is the backstop.
  }
}

/**
 * Maps a store error to what the user should see: 'canceled' when they closed the sheet (not an error), a
 * BillingError with a written message for a pending payment or no connection, and the original error otherwise.
 */
function storeError(err: unknown): 'canceled' {
  const code = (err as Partial<PurchasesError> | null)?.code;
  if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'canceled';
  if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
    throw new BillingError(`Your payment is pending. Your plan changes as soon as ${STORE_NAME} confirms it.`, 'pending');
  }
  if (code === PURCHASES_ERROR_CODE.NETWORK_ERROR) {
    throw new BillingError(`Can’t reach ${STORE_NAME} right now. Check your connection and try again.`, 'network');
  }
  throw err;
}

export const billing: BillingService = {
  isPreview: PREVIEW,

  canManage: (e) => e.pro && e.source === (Platform.OS === 'ios' ? 'app_store' : 'play_store'),

  // Only Google Play can swap one subscription for another from inside the app, and only while the plan is
  // renewing: a canceled or promotional plan has nothing to replace. (iPhone changes plans in Apple's own settings.)
  canChangePlan: (e) =>
    Platform.OS === 'android' && e.pro && e.status === 'active' && e.renewsAt !== null && (e.source === 'play_store' || (PREVIEW && e.source === 'preview')),

  subscribe(uid, onChange) {
    if (!LIVE) {
      current = NO_ENTITLEMENT;
      listeners.add(onChange);
      onChange(current);
      return () => listeners.delete(onChange);
    }

    let active = true;
    const onUpdate = (info: CustomerInfo) => {
      if (active) publish(info);
    };
    const handler = (e: Entitlement) => onChange(e);
    listeners.add(handler);
    identify(uid)
      .then((info) => {
        if (!active) return;
        Purchases.addCustomerInfoUpdateListener(onUpdate);
        if (publish(info).pro) void syncServer();
      })
      .catch((err) => {
        reportError(err, 'billing', { step: 'identify' });
        // An unreachable store is treated as "no plan found" so the app can open the paywall instead of loading forever.
        if (active) onChange(NO_ENTITLEMENT);
      });
    return () => {
      active = false;
      listeners.delete(handler);
      if (configured) Purchases.removeCustomerInfoUpdateListener(onUpdate);
    };
  },

  async purchase(plan: PlanId) {
    if (PREVIEW) {
      current = { ...NO_ENTITLEMENT, pro: true, plan, status: 'preview', source: 'preview' };
      listeners.forEach((l) => l(current));
      return 'unlocked';
    }
    if (!LIVE || !configured) {
      throw new BillingError('Purchases aren’t available in this version of the app yet. Please try again later.', 'not-configured');
    }

    try {
      const offerings = await Purchases.getOfferings();
      const pack = packageFor(offerings.current, plan);
      if (!pack) throw new BillingError('That plan isn’t available right now. Please try again later.', 'not-available');

      const { customerInfo } = await Purchases.purchasePackage(pack);
      if (!publish(customerInfo).pro) {
        throw new BillingError(
          'We couldn’t confirm your purchase yet. If you were charged, tap Restore purchases in a minute or contact support.',
          'unconfirmed',
        );
      }
      void syncServer();
      return 'unlocked';
    } catch (err) {
      const code = (err as Partial<PurchasesError> | null)?.code;
      if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'canceled';
      if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) {
        throw new BillingError(`Your payment is pending. Your plan unlocks as soon as ${STORE_NAME} confirms it.`, 'pending');
      }
      if (code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) {
        // Already owned (a reinstall, or a purchase that didn't reach us): pick it up instead of charging again.
        const info = await Purchases.restorePurchases();
        if (publish(info).pro) {
          void syncServer();
          return 'unlocked';
        }
      }
      if (code === PURCHASES_ERROR_CODE.NETWORK_ERROR) {
        throw new BillingError(`Can’t reach ${STORE_NAME} right now. Check your connection and try again.`, 'network');
      }
      throw err;
    }
  },

  async changePlan(plan: PlanId) {
    const from = current.plan;
    if (!from || from === plan) throw new BillingError('That is already your plan.', 'not-available');
    const kind = changeKind(from, plan);
    if (PREVIEW) {
      current = { ...current, plan };
      listeners.forEach((l) => l(current));
      return kind === 'upgrade' ? 'changed' : 'scheduled';
    }
    if (!LIVE || !configured) {
      throw new BillingError('Purchases aren’t available in this version of the app yet. Please try again later.', 'not-configured');
    }
    const oldProductId = currentProductId(latestInfo);
    if (!oldProductId) {
      throw new BillingError('We couldn’t find your current subscription. Try Restore purchases, or use Manage subscription.', 'not-available');
    }

    try {
      const pack = packageFor((await Purchases.getOfferings()).current, plan);
      if (!pack) throw new BillingError('That plan isn’t available right now. Please try again later.', 'not-available');

      // An upgrade is charged the difference now and keeps the renewal date. A downgrade waits for the paid month to end.
      const replacementMode = kind === 'upgrade' ? STORE_REPLACEMENT_MODE.CHARGE_PRORATED_PRICE : STORE_REPLACEMENT_MODE.DEFERRED;
      const { customerInfo } = await Purchases.purchasePackage(pack, null, { oldProductIdentifier: oldProductId, replacementMode });
      const next = publish(customerInfo);
      void syncServer();
      if (kind === 'downgrade') return 'scheduled';
      if (next.plan !== plan) {
        throw new BillingError(
          'We couldn’t confirm your change yet. If you were charged, tap Restore purchases in a minute or contact support.',
          'unconfirmed',
        );
      }
      return 'changed';
    } catch (err) {
      return storeError(err);
    }
  },

  async manage() {
    await Linking.openURL(managementUrl(latestInfo, Platform.OS === 'ios' ? 'ios' : 'android'));
  },

  /** Asks the store for purchases made with this Google account (a new phone, a reinstall). Never charges. */
  async restore() {
    // In preview there is no store to ask, so this only reports what this session already has. It never unlocks a plan.
    if (!LIVE) return current.pro ? 'restored' : 'none';
    if (!configured) return 'none';
    const info = await Purchases.restorePurchases();
    const entitlement = publish(info);
    if (entitlement.pro) void syncServer();
    return entitlement.pro ? 'restored' : 'none';
  },
};
