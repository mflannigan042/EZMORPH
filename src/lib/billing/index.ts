import { AppState, Linking, Platform } from 'react-native';
import Purchases, {
  PURCHASES_ERROR_CODE,
  STORE_REPLACEMENT_MODE,
  type CustomerInfo,
  type PurchasesError,
  type PurchasesPackage,
} from 'react-native-purchases';

import { choiceId } from '@/constants/plans';
import { AccountError, callFunction, readPlanRecord } from '@/lib/account';
import { reportError } from '@/lib/monitoring';

import { changeKind, currentProductId, entitlementFromCustomerInfo, managementUrl } from './customerInfo';
import { BillingError } from './errors';
import { combined, entitlementFromData } from './serverEntitlement';
import { NO_ENTITLEMENT, type BillingService, type Entitlement, type PlanChoice, type PlanId } from './types';

export * from './errors';
export * from './types';

/**
 * iOS and Android: purchases go through RevenueCat (Google Play Billing on Android; the App Store
 * on iPhone once the Apple account exists, release 2). RevenueCat's customer ID is the Firebase uid.
 *
 * - Access is the RevenueCat entitlements `pro` and `max` (the plan is the highest active one). Access never depends on a product ID.
 * - The same entitlement reaches Firestore `entitlements/{uid}` through the `revenuecatWebhook`
 *   Cloud Function, and `syncPlayEntitlement` is called after a purchase or restore so the AI
 *   functions see it straight away.
 * - A plan bought on the website is in Firestore only, so that record is read too (at sign-in, whenever the app comes
 *   back to the front, and before a purchase, so nobody pays twice). `combined` decides which plan counts.
 * - With no RevenueCat key, a release build can't sell anything. Only a development build
 *   (`__DEV__`) falls back to a PREVIEW unlock that is never charged, so the stub can't ship.
 */
const API_KEY = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
const LIVE = Boolean(API_KEY);
const PREVIEW = !LIVE && __DEV__;
/** How long to wait before asking the server again after it couldn't be reached. */
const SERVER_RETRY_MS = 30_000;
/** The longest the app waits for the plan checks before it opens. */
const START_WAIT_MS = 6_000;
const STORE_NAME = Platform.OS === 'ios' ? 'the App Store' : 'Google Play';

/**
 * The RevenueCat package for each plan: a custom package in the current offering whose identifier is `choiceId`
 * (`pro`, `pro_yearly`, `max`, `max_yearly`; set up in the RevenueCat dashboard, see docs/android-billing.md).
 */
const packageFor = (offering: { availablePackages: PurchasesPackage[] } | null | undefined, choice: PlanChoice) =>
  offering?.availablePackages.find((p) => p.identifier === choiceId(choice));

const listeners = new Set<(e: Entitlement) => void>();
/** What this phone's store says. `null` until it has answered. */
let store: Entitlement | null = null;
/** What the server says. `null` until it has answered. */
let server: Entitlement | null = null;
/** The signed-in person both of those belong to. */
let owner: string | null = null;
let latestInfo: CustomerInfo | null = null;
let configured = false;

const current = () => combined(store, server);
const tell = () => listeners.forEach((l) => l(current()));

/** Takes in the store's answer. Returns the store's own plan, which is what a purchase or restore has to check. */
function publish(info: CustomerInfo): Entitlement {
  latestInfo = info;
  store = entitlementFromCustomerInfo(info);
  tell();
  return store;
}

/** Asks the server for this person's plan. Keeps the last answer when it can't be reached. True when it answered. */
async function readServer(uid: string): Promise<boolean> {
  try {
    const next = entitlementFromData(await readPlanRecord(uid));
    if (owner === uid) server = next;
    return true;
  } catch (err) {
    // No connection is not a fault of ours; anything else is worth knowing about.
    if (!(err instanceof AccountError && err.code === 'unavailable')) reportError(err, 'billing', { step: 'server-plan' });
    return false;
  }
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

/** Google Play and Apple only cancel on their own pages, so managing and canceling open the same one. */
const openStore = async () => {
  await Linking.openURL(managementUrl(latestInfo, Platform.OS === 'ios' ? 'ios' : 'android'));
};

export const billing: BillingService = {
  isPreview: PREVIEW,
  isTestMode: async () => false,

  canManage: (e) => e.pro && e.source === (Platform.OS === 'ios' ? 'app_store' : 'play_store'),

  // Only Google Play can swap one subscription for another from inside the app, and only while the plan is
  // renewing: a canceled or promotional plan has nothing to replace. (iPhone changes plans in Apple's own settings.)
  canChangePlan: (e) =>
    Platform.OS === 'android' && e.pro && e.status === 'active' && e.renewsAt !== null && (e.source === 'play_store' || (PREVIEW && e.source === 'preview')),

  subscribe(uid, onChange) {
    if (owner !== uid) {
      owner = uid;
      store = LIVE ? null : NO_ENTITLEMENT;
      server = null;
      latestInfo = null;
    }
    let active = true;
    // Held back until a plan is found or both have been asked, so a paid person never sees the tools locked for a
    // moment. A slow connection holds the app for START_WAIT_MS at most; a later answer still arrives.
    let ready = false;
    const handler = (e: Entitlement) => {
      if (e.pro) ready = true;
      if (active && ready) onChange(e);
    };
    listeners.add(handler);
    const onUpdate = (info: CustomerInfo) => {
      if (active) publish(info);
    };

    const askStore = async () => {
      if (!LIVE) return;
      try {
        const info = await identify(uid);
        if (!active) return;
        Purchases.addCustomerInfoUpdateListener(onUpdate);
        if (publish(info).pro) void syncServer();
      } catch (err) {
        // An unreachable store must not keep the app loading; the server's record still counts.
        reportError(err, 'billing', { step: 'identify' });
      }
    };

    let retry: ReturnType<typeof setTimeout> | undefined;
    const askServer = async () => {
      clearTimeout(retry);
      const answered = await readServer(uid);
      if (!active) return;
      if (answered) tell();
      else retry = setTimeout(askServer, SERVER_RETRY_MS);
    };

    const start = () => {
      clearTimeout(waited);
      if (ready) return;
      ready = true;
      handler(current());
    };
    const waited = setTimeout(start, START_WAIT_MS);
    void Promise.all([askStore(), askServer()]).then(start);
    // Back from the browser, perhaps with a plan just bought or canceled on the website.
    const front = AppState.addEventListener('change', (state) => {
      if (state === 'active') void askServer();
    });

    return () => {
      active = false;
      clearTimeout(retry);
      clearTimeout(waited);
      front.remove();
      listeners.delete(handler);
      if (configured) Purchases.removeCustomerInfoUpdateListener(onUpdate);
    };
  },

  async purchase({ plan, period }: PlanChoice, consent) {
    if (PREVIEW) {
      store = { ...NO_ENTITLEMENT, pro: true, plan, period, status: 'preview', source: 'preview' };
      tell();
      return 'unlocked';
    }
    if (!LIVE || !configured) {
      throw new BillingError('Purchases aren’t available in this version of the app yet. Please try again later.', 'not-configured');
    }

    // A plan already paid for on the website: turn it on instead of selling a second one. If the website's record has
    // never been read, don't sell blind.
    const answered = owner !== null && (await readServer(owner));
    if (!answered && !server) {
      throw new BillingError('Couldn’t check your account for a plan you already have. Check your connection and try again.', 'network');
    }
    if (current().pro) {
      tell();
      return 'unlocked';
    }

    try {
      const offerings = await Purchases.getOfferings();
      const pack = packageFor(offerings.current, { plan, period });
      if (!pack) throw new BillingError('That plan isn’t available right now. Please try again later.', 'not-available');

      // Saved before the store's sheet opens, so nothing is sold without a record of what was agreed to.
      await callFunction('recordPlanConsent', { plan, period, consent, platform: Platform.OS }, 'Purchases aren’t set up on the server yet.');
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
    const from = store?.plan ?? null;
    if (!from || from === plan) throw new BillingError('That is already your plan.', 'not-available');
    const kind = changeKind(from, plan);
    if (PREVIEW) {
      store = { ...(store ?? NO_ENTITLEMENT), plan };
      tell();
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
      const pack = packageFor((await Purchases.getOfferings()).current, { plan, period: store?.period ?? 'monthly' });
      if (!pack) throw new BillingError('That plan isn’t available right now. Please try again later.', 'not-available');

      // An upgrade is charged the difference now and keeps the renewal date. A downgrade waits for the paid period to end.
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

  manage: openStore,
  cancel: openStore,

  /** Asks the website's record, then the store for purchases made with this Google account (a new phone, a reinstall). Never charges. */
  async restore(uid) {
    const answered = await readServer(uid);
    if (answered) tell();
    if (current().pro) return 'restored';
    // In preview there is no store to ask. It never unlocks a plan.
    if (LIVE && configured && publish(await Purchases.restorePurchases()).pro) {
      void syncServer();
      return 'restored';
    }
    if (!answered) throw new BillingError('Couldn’t check your purchases. Check your connection and try again.', 'network');
    return 'none';
  },
};
