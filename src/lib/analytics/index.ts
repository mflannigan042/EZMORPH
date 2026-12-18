import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { isOffline } from '@/lib/network';
import { readLocal, removeLocal, writeLocal } from '@/lib/storage';

import { createAnalytics, type Consent } from './client';

export type { Consent } from './client';
export type { EventMap, EventName } from './events';

/**
 * Usage statistics (PostHog, EU cloud), behind a consent choice. With no `EXPO_PUBLIC_POSTHOG_KEY`
 * set at build time the whole thing is switched off: no prompt, no requests.
 */
const analytics = createAnalytics({
  key: process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '',
  host: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com',
  storage: { read: readLocal, write: writeLocal, remove: removeLocal },
  send: async (url, body) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
    });
    if (!response.ok) throw new Error(`Analytics responded ${response.status}`);
  },
  uuid: randomUUID,
  now: Date.now,
  isOffline,
  base: { platform: Platform.OS, app_version: Constants.expoConfig?.version ?? 'unknown' },
});

/** True when analytics are set up in this build, so the consent choice is worth showing. */
export const analyticsAvailable = analytics.available;

export const track = analytics.track;
export const setAnalyticsConsent = analytics.setConsent;

/** The person's choice: 'granted', 'denied', or null if they haven't chosen yet. */
export function useAnalyticsConsent(): Consent | null {
  return useSyncExternalStore(analytics.subscribe, analytics.consent, () => null);
}

// Send what is waiting when the app goes to the background or the tab is hidden.
AppState.addEventListener('change', (state) => {
  if (state !== 'active') void analytics.flush();
});
