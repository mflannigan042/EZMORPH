import { createContext, useContext, useMemo, useState, type PropsWithChildren } from 'react';

/**
 * App-wide session state: onboarding, signed-in user and Pro access.
 *
 * PREVIEW ONLY: Firebase Authentication and RevenueCat are not connected yet.
 * `signIn` and `startTrial` below only flip local state so the screens can be
 * built and tested. They will be replaced by:
 *   - signIn      -> Firebase Auth (Apple, Google, email link, phone code)
 *   - startTrial  -> RevenueCat purchase of the Monthly plan with its 3-day trial
 *   - isPro       -> RevenueCat `pro` entitlement, checked on launch and on change
 */
export type SignInMethod = 'apple' | 'google' | 'email' | 'phone';

export type User = { id: string; displayName: string; method: SignInMethod };

type Session = {
  hasOnboarded: boolean;
  user: User | null;
  isPro: boolean;
  completeOnboarding: () => void;
  signIn: (method: SignInMethod) => Promise<void>;
  startTrial: () => Promise<void>;
  signOut: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isPro, setIsPro] = useState(false);

  const value = useMemo<Session>(
    () => ({
      hasOnboarded,
      user,
      isPro,
      completeOnboarding: () => setHasOnboarded(true),
      signIn: async (method) => {
        // TODO(firebase): replace with the real provider sign-in flow.
        setUser({ id: `preview-${method}`, displayName: 'Preview user', method });
      },
      startTrial: async () => {
        // TODO(revenuecat): purchase the Monthly package and read the `pro` entitlement.
        setIsPro(true);
      },
      signOut: () => {
        setUser(null);
        setIsPro(false);
      },
    }),
    [hasOnboarded, user, isPro],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
