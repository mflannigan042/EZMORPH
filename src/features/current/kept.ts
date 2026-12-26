/**
 * Choices that outlive the screen they were made on: a screen that is closed and opened again shows them as
 * they were. Held in memory only, and dropped when a different person signs in. Pure, so it can be tested.
 */
type Entry = { value: unknown; listeners: Set<() => void> };

const entries = new Map<string, Entry>();
let owner: string | null = null;

export function keptEntry<T>(key: string, initial: T | (() => T)): Entry {
  let e = entries.get(key);
  if (!e) {
    e = { value: typeof initial === 'function' ? (initial as () => T)() : initial, listeners: new Set() };
    entries.set(key, e);
  }
  return e;
}

export function setKept<T>(key: string, initial: T | (() => T), next: T | ((prev: T) => T)): void {
  const e = keptEntry(key, initial);
  const value = typeof next === 'function' ? (next as (prev: T) => T)(e.value as T) : next;
  if (Object.is(value, e.value)) return;
  e.value = value;
  e.listeners.forEach((l) => l());
}

/** Signing out or in as someone else forgets everything, so one person never sees another's photos. */
export function setKeptOwner(next: string | null): void {
  if (next === owner) return;
  owner = next;
  entries.clear();
}
