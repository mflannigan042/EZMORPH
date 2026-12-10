import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { auth, type AuthUser } from '@/lib/auth';
import { readLocal, writeLocal } from '@/lib/storage';

/**
 * App-wide session state: onboarding, signed-in user and Pro access.
 *
 * - `user` comes from the platform auth service (Firebase on web; preview
 *   mode on iOS and Android until their Firebase config files are added).
 * - `isPro` is PREVIEW ONLY: RevenueCat is not connected yet, so `startTrial`
 *   just flips local state. It will read the RevenueCat `pro` entitlement.
 */
type Session = {
  ready: boolean;
  hasOnboarded: boolean;
  user: AuthUser | null;
  isPro: boolean;
  completeOnboarding: () => void;
  startTrial: () => Promise<void>;
  signOut: () => Promise<void>;
};

const ONBOARDED_KEY = 'ezmorph.onboarded';

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [hasOnboarded, setHasOnboarded] = useState(() => readLocal(ONBOARDED_KEY) === '1');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isPro, setIsPro] = useState(false);

  useEffect(
    () =>
      auth.subscribe((next) => {
        setUser(next);
        if (!next) setIsPro(false);
        setReady(true);
      }),
    [],
  );

  const value = useMemo<Session>(
    () => ({
      ready,
      hasOnboarded,
      user,
      isPro,
      completeOnboarding: () => {
        writeLocal(ONBOARDED_KEY, '1');
        setHasOnboarded(true);
      },
      startTrial: async () => {
        // TODO(revenuecat): purchase the Monthly package and read the `pro` entitlement.
        setIsPro(true);
      },
      signOut: async () => {
        await auth.signOut();
        setIsPro(false);
      },
    }),
    [ready, hasOnboarded, user, isPro],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
