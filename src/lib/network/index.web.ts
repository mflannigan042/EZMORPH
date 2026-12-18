import { useSyncExternalStore } from 'react';

export * from './status';

/**
 * The browser's own online and offline events. The network library's web version only listens to
 * the Network Information API, which Chrome doesn't fire when the connection drops, so it would
 * miss it. This can't see "connected to Wi-Fi but no internet"; a request that fails for that
 * reason still shows its own "can't reach EZMorph" message.
 */
const current = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

function subscribe(listener: () => void): () => void {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

/** True while the browser is offline. Re-renders when that changes. */
export function useOffline(): boolean {
  return useSyncExternalStore(subscribe, current, () => false);
}

/** The same answer outside React, for checks at the start of an action. */
export function isOffline(): boolean {
  return current();
}
