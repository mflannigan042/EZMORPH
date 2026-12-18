import NetInfo from '@react-native-community/netinfo';
import { useSyncExternalStore } from 'react';

import { isOfflineState } from './status';

export * from './status';

/**
 * One shared view of the connection for the phone apps (the web uses `index.web.ts`). The library keeps
 * the state; this only remembers whether it is offline and tells React when that changes. On phones the
 * library asks the operating system whether the internet is reachable, so nothing here contacts a third party.
 */
let offline = false;
let started = false;
const listeners = new Set<() => void>();

function start(): void {
  if (started) return;
  started = true;
  NetInfo.addEventListener((state) => {
    const next = isOfflineState(state);
    if (next === offline) return;
    offline = next;
    listeners.forEach((listener) => listener());
  });
}

function subscribe(listener: () => void): () => void {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True while the device has no connection. Re-renders when that changes. */
export function useOffline(): boolean {
  return useSyncExternalStore(subscribe, () => offline, () => false);
}

/** The same answer outside React, for checks at the start of an action. */
export function isOffline(): boolean {
  start();
  return offline;
}
