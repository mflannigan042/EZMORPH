/** What the network library tells us about the connection. `null` or `undefined` means "not known yet". */
export type NetState = { isConnected: boolean | null; isInternetReachable?: boolean | null };

/**
 * True only when the device says it has no connection or no way out to the internet.
 * "Not known yet" counts as online, so a slow check never blocks anyone from signing in.
 */
export function isOfflineState(state: NetState): boolean {
  return state.isConnected === false || state.isInternetReachable === false;
}

/** The things that need a connection. Editing a photo on the device is not one of them. */
export type OnlineFeature = 'sign-in' | 'purchase' | 'restore' | 'manage' | 'ai' | 'account';

const REASONS: Record<OnlineFeature, string> = {
  'sign-in': 'sign in',
  purchase: 'start your plan',
  restore: 'check your purchases',
  manage: 'manage your subscription',
  ai: 'use the AI tools',
  account: 'delete your account',
};

/** The line shown when someone tries a feature that needs a connection while offline. */
export function offlineMessage(feature: OnlineFeature): string {
  return `You’re offline. Connect to the internet to ${REASONS[feature]}.`;
}

/** The banner shown on every screen while offline. */
export const OFFLINE_BANNER = 'You’re offline. Editing and exporting still work. Sign-in, purchases and AI tools need a connection.';
