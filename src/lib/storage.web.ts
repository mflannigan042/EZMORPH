/**
 * Small key-value helpers for per-device conveniences (onboarding seen, email
 * awaiting a sign-in link, default export format). Uses localStorage, with an
 * in-memory copy for when storage is blocked. iOS and Android keep these in a
 * file instead (see `storage.ts`). Never store anything important here:
 * storage can be blocked or cleared at any time.
 */
const memory = new Map<string, string>();

function store(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readLocal(key: string): string | null {
  try {
    const s = store();
    return s ? s.getItem(key) : (memory.get(key) ?? null);
  } catch {
    return memory.get(key) ?? null;
  }
}

export function writeLocal(key: string, value: string): void {
  memory.set(key, value);
  try {
    store()?.setItem(key, value);
  } catch {
    // Storage blocked; the in-memory copy still works for this session.
  }
}

export function removeLocal(key: string): void {
  memory.delete(key);
  try {
    store()?.removeItem(key);
  } catch {
    // Nothing to do.
  }
}
