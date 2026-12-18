import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';

import { track } from '@/lib/analytics';
import { auth, type AuthUser } from '@/lib/auth';
import { billing, NO_ENTITLEMENT, type Entitlement, type PlanId } from '@/lib/billing';
import { setMonitoringUser } from '@/lib/monitoring';
import { readLocal, writeLocal } from '@/lib/storage';

/**
 * App-wide session state: onboarding, signed-in user and Pro access.
 *
 * - `user` comes from Firebase Auth (JS SDK on web, React Native Firebase on phones).
 * - `entitlement` comes from the billing service. On web it is the
 *   Firestore entitlements/{uid} document that Cloud Functions keep in step
 *   with Stripe. On iOS and Android it is the RevenueCat `pro` entitlement.
 */
type Session = {
  ready: boolean;
  hasOnboarded: boolean;
  user: AuthUser | null;
  entitlement: Entitlement;
  isPro: boolean;
  completeOnboarding: () => void;
  /** Starts a purchase. On web this navigates away to Stripe Checkout; on phones the store's sheet opens. */
  purchase: (plan: PlanId) => Promise<'redirected' | 'unlocked' | 'canceled'>;
  /** Opens where the plan is managed: the Stripe Customer Portal (web) or Google Play (Android). */
  manageSubscription: () => Promise<void>;
  /** Looks for a purchase this account already owns. Never charges. */
  restorePurchases: () => Promise<'restored' | 'none'>;
  signOut: () => Promise<void>;
};

const ONBOARDED_KEY = 'ezmorph.onboarded';

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [authReady, setAuthReady] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(() => readLocal(ONBOARDED_KEY) === '1');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [entitlement, setEntitlement] = useState<Entitlement>(NO_ENTITLEMENT);
  // Which user the current entitlement belongs to; avoids showing the paywall
  // for a moment while a signed-in user's entitlement is still loading.
  const [entitlementFor, setEntitlementFor] = useState<string | null>(null);

  // True once Firebase has told us who is signed in at launch. A user who appears after that signed in
  // during this visit (a returning session is restored in the first callback).
  const sawFirstAuth = useRef(false);
  useEffect(
    () =>
      auth.subscribe((next) => {
        if (sawFirstAuth.current && next) track('sign_in', { method: next.method });
        sawFirstAuth.current = true;
        setUser(next);
        setAuthReady(true);
      }),
    [],
  );

  const uid = user?.id ?? null;
  useEffect(() => {
    setMonitoringUser(uid);
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return billing.subscribe(uid, (next) => {
      setEntitlement(next);
      setEntitlementFor(uid);
    });
  }, [uid]);

  const loaded = Boolean(uid) && entitlementFor === uid;
  const ready = authReady && (!uid || loaded);
  // A previous user's entitlement is never shown to the next user.
  const current = loaded ? entitlement : NO_ENTITLEMENT;

  // Pro turning on during this visit (the trial or purchase went through). Pro that was already on
  // when the entitlement first loaded is not a conversion, so it is not counted.
  const proSeen = useRef<{ uid: string; pro: boolean } | null>(null);
  useEffect(() => {
    if (!uid || !loaded) {
      proSeen.current = null;
      return;
    }
    const before = proSeen.current;
    proSeen.current = { uid, pro: current.pro };
    if (before && before.uid === uid && !before.pro && current.pro) {
      track('pro_active', { plan: current.plan ?? 'unknown', source: current.source ?? 'unknown' });
    }
  }, [uid, loaded, current.pro, current.plan, current.source]);

  const value = useMemo<Session>(
    () => ({
      ready,
      hasOnboarded,
      user,
      entitlement: current,
      isPro: current.pro,
      completeOnboarding: () => {
        writeLocal(ONBOARDED_KEY, '1');
        setHasOnboarded(true);
        track('onboarding_done');
      },
      purchase: (plan) => billing.purchase(plan),
      manageSubscription: () => billing.manage(),
      restorePurchases: async () => {
        if (!uid) return 'none';
        return billing.restore(uid);
      },
      signOut: () => auth.signOut(),
    }),
    [ready, hasOnboarded, user, uid, current],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
