import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  isFirebaseEmailLink,
  publishPendingEmailLink,
  subscribeToPendingEmailLink,
  takePendingEmailLink,
} from './pendingEmailLink.ts';

test('accepts Firebase email links only on the configured HTTPS host and path', () => {
  assert.equal(isFirebaseEmailLink('https://ezmorph.app/__/auth/links?mode=signIn&oobCode=abc'), true);
  assert.equal(isFirebaseEmailLink('http://ezmorph.app/__/auth/links?mode=signIn'), false);
  assert.equal(isFirebaseEmailLink('https://www.ezmorph.app/__/auth/links?mode=signIn'), false);
  assert.equal(isFirebaseEmailLink('https://ezmorph.app/sign-in?mode=signIn'), false);
  assert.equal(isFirebaseEmailLink('not a URL'), false);
});

test('publishes a warm-start link and allows it to be consumed once', () => {
  takePendingEmailLink();
  const received: string[] = [];
  const unsubscribe = subscribeToPendingEmailLink((url) => received.push(url));
  const link = 'https://ezmorph.app/__/auth/links?mode=signIn&oobCode=abc';

  publishPendingEmailLink(link);

  assert.deepEqual(received, [link]);
  assert.equal(takePendingEmailLink(), link);
  assert.equal(takePendingEmailLink(), null);
  unsubscribe();
  publishPendingEmailLink(link);
  assert.deepEqual(received, [link]);
  takePendingEmailLink();
});
