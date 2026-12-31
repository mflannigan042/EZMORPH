import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appCheckVerdict, dayKey, giveBackDaily, mayUseAi, parseUsers, reachesWarning, takeDaily } from './aiGuard.js';

test('a plan paid with real money may use AI', () => {
  assert.equal(mayUseAi(true, 'anyone', []), true);
});

test('a test-mode plan may not, unless the account is approved', () => {
  assert.equal(mayUseAi(false, 'stranger', ['owner']), false);
  assert.equal(mayUseAi(false, 'owner', ['owner']), true);
});

test('an old entitlement that does not say whether it was live counts as a test one', () => {
  for (const live of [undefined, null, 'true', 1]) assert.equal(mayUseAi(live, 'stranger', []), false);
});

test('the approved list ignores spaces and empty entries, so an empty setting approves nobody', () => {
  assert.deepEqual(parseUsers(' a, b ,,'), ['a', 'b']);
  assert.deepEqual(parseUsers(''), []);
  assert.equal(mayUseAi(false, '', parseUsers('')), false);
});

test('the daily total stops at the limit', () => {
  assert.equal(takeDaily(undefined, 2), 1);
  assert.equal(takeDaily(1, 2), 2);
  assert.equal(takeDaily(2, 2), null);
  assert.equal(takeDaily(undefined, 0), null);
});

test('the warning comes once, at 70% of the daily total', () => {
  const warned = (limit: number) => Array.from({ length: limit }, (_, i) => i + 1).filter((n) => reachesWarning(n, limit));
  assert.deepEqual(warned(500), [350]);
  assert.deepEqual(warned(3), [3]);
  assert.deepEqual(warned(1), [1]);
});

test('giving an edit back never goes below zero', () => {
  assert.equal(giveBackDaily(3), 2);
  assert.equal(giveBackDaily(0), 0);
  assert.equal(giveBackDaily(undefined), 0);
});

test('the day is the UTC day', () => {
  assert.equal(dayKey(new Date('2026-12-27T23:59:59Z')), '2026-12-27');
});

test('App Check: a request from the real app always passes', () => {
  for (const setting of ['log', 'enforce']) assert.equal(appCheckVerdict(true, 'anyone', [], setting), 'pass');
});

test('App Check: without proof a request is refused only when enforcing', () => {
  assert.equal(appCheckVerdict(false, 'stranger', ['owner'], 'enforce'), 'refuse');
  for (const setting of ['log', '', 'Enforce ', 'true']) assert.equal(appCheckVerdict(false, 'stranger', ['owner'], setting), 'log');
});

test('App Check: approved test accounts pass without proof', () => {
  assert.equal(appCheckVerdict(false, 'owner', ['owner'], 'enforce'), 'pass');
  assert.equal(appCheckVerdict(false, '', parseUsers(''), 'enforce'), 'refuse');
});
