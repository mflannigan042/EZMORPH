import { cleanProps, type EventMap, type EventName } from './events.ts';

/**
 * EZMorph's usage statistics. A small client for PostHog's public capture API instead of PostHog's
 * app SDK, so the app controls exactly what leaves the device: no automatic capture, no session
 * recording, no device or advertising IDs and no person profiles.
 *
 * Nothing is sent until the person chooses "Allow". Before that, and after "No thanks", `track` does nothing.
 * Plain TypeScript with its dependencies passed in, so it can be unit-tested with `node --test`.
 */
export type Consent = 'granted' | 'denied';

export const CONSENT_KEY = 'ezmorph.analytics.consent';
export const ID_KEY = 'ezmorph.analytics.id';

type KeyValue = {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
};

export type AnalyticsDeps = {
  /** PostHog project key. Empty means analytics are not set up and everything is a no-op. */
  key: string;
  /** PostHog address, e.g. https://eu.i.posthog.com */
  host: string;
  storage: KeyValue;
  send: (url: string, body: string) => Promise<void>;
  uuid: () => string;
  now: () => number;
  isOffline: () => boolean;
  /** Runs `fn` soon, once. Defaults to a 5-second timer. */
  schedule?: (fn: () => void) => void;
  /** Sent with every event: which platform and app version. */
  base: { platform: string; app_version: string };
};

type Queued = { event: string; properties: Record<string, unknown>; timestamp: string };

const MAX_QUEUE = 50;
const BATCH_AT = 10;

export function createAnalytics(deps: AnalyticsDeps) {
  const { key, host, storage } = deps;
  const available = key.length > 0;
  const schedule = deps.schedule ?? ((fn) => void setTimeout(fn, 5000));
  const sessionId = deps.uuid();
  const listeners = new Set<() => void>();
  let queue: Queued[] = [];
  let timerSet = false;
  let sending = false;

  const readConsent = (): Consent | null => {
    const raw = storage.read(CONSENT_KEY);
    return raw === 'granted' || raw === 'denied' ? raw : null;
  };
  // The consent choice is read once and kept; `setConsent` is the only writer.
  let consent: Consent | null = available ? readConsent() : null;

  const anonId = (): string => {
    const saved = storage.read(ID_KEY);
    if (saved) return saved;
    const fresh = deps.uuid();
    storage.write(ID_KEY, fresh);
    return fresh;
  };

  async function flush(): Promise<void> {
    timerSet = false;
    if (sending || queue.length === 0 || consent !== 'granted' || deps.isOffline()) return;
    sending = true;
    const batch = queue;
    queue = [];
    try {
      await deps.send(`${host}/batch/`, JSON.stringify({ api_key: key, batch }));
    } catch {
      // Keep them for the next try, but never let the queue grow without limit.
      queue = [...batch, ...queue].slice(-MAX_QUEUE);
    } finally {
      sending = false;
    }
  }

  function arm() {
    if (timerSet) return;
    timerSet = true;
    schedule(() => void flush());
  }

  return {
    available,
    consent: () => consent,

    /** Records the person's choice. "No thanks" also forgets the anonymous ID and drops anything waiting to be sent. */
    setConsent(next: Consent): void {
      if (!available) return;
      consent = next;
      storage.write(CONSENT_KEY, next);
      if (next === 'denied') {
        storage.remove(ID_KEY);
        queue = [];
      }
      listeners.forEach((l) => l());
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    track<N extends EventName>(name: N, props: EventMap[N] | Record<string, never> = {}): void {
      if (!available || consent !== 'granted') return;
      queue.push({
        event: name,
        timestamp: new Date(deps.now()).toISOString(),
        properties: {
          ...cleanProps(name, props as Record<string, unknown>),
          distinct_id: anonId(),
          $session_id: sessionId,
          $lib: 'ezmorph',
          // No person profile, and PostHog must not look up a location from the IP address.
          $process_person_profile: false,
          $geoip_disable: true,
          platform: deps.base.platform,
          app_version: deps.base.app_version,
        },
      });
      if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
      if (queue.length >= BATCH_AT) void flush();
      else arm();
    },

    flush,
    /** For tests: what is waiting to be sent. */
    pending: () => queue.length,
  };
}
