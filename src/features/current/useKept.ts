import { useCallback, useSyncExternalStore } from 'react';

import { keptEntry, setKept } from './kept';

/** `useState` whose value survives leaving the screen. `key` must be unique in the app. */
export function useKept<T>(key: string, initial: T | (() => T)) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const { listeners } = keptEntry(key, initial);
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    // The first value is only read once, when the key is new.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  const read = () => keptEntry(key, initial).value as T;
  const value = useSyncExternalStore(subscribe, read, read);
  const set = useCallback(
    (next: T | ((prev: T) => T)) => setKept<T>(key, initial, next),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return [value, set] as const;
}
