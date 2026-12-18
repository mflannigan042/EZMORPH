import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { isNetworkNoise, scrubBreadcrumb, scrubEvent } from './scrub';

/**
 * Crash and error reporting (Sentry). With no `EXPO_PUBLIC_SENTRY_DSN` set at build time it does
 * nothing. The SDK is loaded with a dynamic import, so on the web it is a separate file that
 * doesn't count against the first-load budget, and nothing here blocks the first screen.
 *
 * Privacy: no session replay, no screenshots and no view hierarchy (they would show the photo),
 * no tracing, no personal data by default, and `scrubEvent` removes what is left. See scrub.ts.
 */
export type ErrorArea = 'render' | 'export' | 'ai' | 'billing' | 'auth' | 'storage';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN ?? '';

type SentrySdk = typeof import('@sentry/react-native');
let sdk: Promise<SentrySdk | null> | null = null;

function load(): Promise<SentrySdk | null> | null {
  if (!DSN) return null;
  sdk ??= import('@sentry/react-native')
    .then((Sentry) => {
      Sentry.init({
        dsn: DSN,
        environment: __DEV__ ? 'development' : 'production',
        // The web has no native release name, so give it the app version.
        release: Platform.OS === 'web' ? `ezmorph-web@${Constants.expoConfig?.version ?? 'unknown'}` : undefined,
        sendDefaultPii: false,
        attachScreenshot: false,
        attachViewHierarchy: false,
        tracesSampleRate: 0,
        maxBreadcrumbs: 30,
        // Sessions give the crash-free-sessions number the PRD asks for as a release gate.
        enableAutoSessionTracking: true,
        beforeSend: scrubEvent,
        beforeBreadcrumb: scrubBreadcrumb,
      });
      return Sentry;
    })
    .catch(() => null);
  return sdk;
}

/** Call once, as early as possible (the root layout does). */
export function initMonitoring(): void {
  void load();
}

/**
 * Reports an error that was caught and shown to the person as a plain message. `area` says which
 * part of the app it came from. Connection failures are skipped: they are not bugs.
 */
export function reportError(error: unknown, area: ErrorArea, details?: Record<string, string>): void {
  if (isNetworkNoise(error)) return;
  void load()?.then((Sentry) => Sentry?.captureException(error, { tags: { area, ...details } }));
}

/** Tags reports with the random account ID (never an email or name), or clears it on sign-out. */
export function setMonitoringUser(id: string | null): void {
  void load()?.then((Sentry) => Sentry?.setUser(id ? { id } : null));
}
