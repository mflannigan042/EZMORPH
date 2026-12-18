import type { ReactNode } from 'react';

/** Sharing into the app is Android-only; the web version has nothing to wire up. */
export function ShareIntentRoot({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useSharedPhoto(
  _onPhoto: (uri: string, warning: string | null) => Promise<void>,
  _onFail: (message: string) => void,
) {}
