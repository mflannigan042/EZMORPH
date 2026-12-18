import assert from 'node:assert/strict';
import { test } from 'node:test';

import { OFFLINE_BANNER, offlineMessage, isOfflineState, type OnlineFeature } from './status.ts';

test('offline only when the device says so', () => {
  assert.equal(isOfflineState({ isConnected: false }), true);
  assert.equal(isOfflineState({ isConnected: true, isInternetReachable: false }), true);
  assert.equal(isOfflineState({ isConnected: true, isInternetReachable: true }), false);
});

test('not known yet counts as online', () => {
  assert.equal(isOfflineState({ isConnected: null }), false);
  assert.equal(isOfflineState({ isConnected: true, isInternetReachable: null }), false);
  assert.equal(isOfflineState({ isConnected: true }), false);
});

test('every feature has its own plain message', () => {
  const features: OnlineFeature[] = ['sign-in', 'purchase', 'restore', 'manage', 'ai', 'account'];
  const messages = features.map(offlineMessage);
  assert.equal(new Set(messages).size, features.length);
  for (const m of messages) assert.match(m, /^You’re offline\. Connect to the internet to .+\.$/);
});

test('the banner says what still works', () => {
  assert.match(OFFLINE_BANNER, /Editing and exporting still work/);
});
