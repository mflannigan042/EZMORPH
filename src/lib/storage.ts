import { Platform } from 'react-native';

/**
 * Small key-value helpers for per-device conveniences (onboarding seen,
 * email awaiting a sign-in link). Uses localStorage on web and memory on
 * iOS/Android for now. Never store anything important here: storage can be
 * blocked or cleared at any time.
 */
const memory = new Map<string, string>();

function store(): Storage | null {
  if (Platform.OS !== 'web') return null;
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
