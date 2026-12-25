const AUTH_LINK_HOST = 'ezmorph.app';

let pendingEmailLink: string | null = null;
const listeners = new Set<(url: string) => void>();

export function isFirebaseEmailLink(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === AUTH_LINK_HOST &&
      parsed.pathname === '/__/auth/links'
    );
  } catch {
    return false;
  }
}

export function publishPendingEmailLink(url: string): void {
  pendingEmailLink = url;
  for (const listener of listeners) listener(url);
}

export function takePendingEmailLink(): string | null {
  const url = pendingEmailLink;
  pendingEmailLink = null;
  return url;
}

export function subscribeToPendingEmailLink(listener: (url: string) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
