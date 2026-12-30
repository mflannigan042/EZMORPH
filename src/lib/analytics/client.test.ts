import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CONSENT_KEY, ID_KEY, createAnalytics } from './client.ts';
import { cleanProps } from './events.ts';

function setup(opts: { key?: string; saved?: Record<string, string>; offline?: boolean; fail?: boolean } = {}) {
  const store = new Map<string, string>(Object.entries(opts.saved ?? {}));
  const sent: { url: string; body: { api_key: string; batch: { event: string; properties: Record<string, unknown> }[] } }[] = [];
  let n = 0;
  const state = { offline: opts.offline ?? false, fail: opts.fail ?? false };
  const analytics = createAnalytics({
    key: opts.key ?? 'phc_test',
    host: 'https://us.i.posthog.com',
    storage: {
      read: (k) => store.get(k) ?? null,
      write: (k, v) => void store.set(k, v),
      remove: (k) => void store.delete(k),
    },
    send: async (url, body) => {
      if (state.fail) throw new Error('down');
      sent.push({ url, body: JSON.parse(body) });
    },
    uuid: () => `id-${++n}`,
    now: () => 1_700_000_000_000,
    isOffline: () => state.offline,
    schedule: () => {},
    base: { platform: 'web', app_version: '1.0.0' },
  });
  return { analytics, store, sent, state };
}

test('nothing is sent before the person chooses', async () => {
  const { analytics, sent } = setup();
  assert.equal(analytics.consent(), null);
  analytics.track('paywall_view');
  await analytics.flush();
  assert.equal(analytics.pending(), 0);
  assert.equal(sent.length, 0);
});

test('"No thanks" sends nothing and forgets the ID', async () => {
  const { analytics, store, sent } = setup({ saved: { [CONSENT_KEY]: 'denied', [ID_KEY]: 'old' } });
  analytics.track('paywall_view');
  await analytics.flush();
  assert.equal(sent.length, 0);
  analytics.setConsent('denied');
  assert.equal(store.has(ID_KEY), false);
});

test('without a project key everything is a no-op, even if consent was saved', async () => {
  const { analytics, store, sent } = setup({ key: '', saved: { [CONSENT_KEY]: 'granted' } });
  assert.equal(analytics.available, false);
  analytics.setConsent('granted');
  analytics.track('paywall_view');
  await analytics.flush();
  assert.equal(sent.length, 0);
  assert.equal(store.get(CONSENT_KEY), 'granted');
  assert.equal(analytics.consent(), null);
});

test('after "Allow" an event goes out with an anonymous ID and no person data', async () => {
  const { analytics, sent } = setup();
  analytics.setConsent('granted');
  analytics.track('export_done', { format: 'png', preset: 'ig-portrait', seconds_since_photo: 12 });
  await analytics.flush();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://us.i.posthog.com/batch/');
  assert.equal(sent[0].body.api_key, 'phc_test');
  const [event] = sent[0].body.batch;
  assert.equal(event.event, 'export_done');
  assert.deepEqual(event.properties, {
    format: 'png',
    preset: 'ig-portrait',
    seconds_since_photo: 12,
    distinct_id: 'id-2',
    $session_id: 'id-1',
    $lib: 'ezmorph',
    $process_person_profile: false,
    $geoip_disable: true,
    platform: 'web',
    app_version: '1.0.0',
  });
});

test('the anonymous ID is kept between events and is not an account ID', async () => {
  const { analytics, sent } = setup();
  analytics.setConsent('granted');
  analytics.track('paywall_view');
  analytics.track('photo_open');
  await analytics.flush();
  const ids = sent[0].body.batch.map((e) => e.properties.distinct_id);
  assert.equal(ids[0], ids[1]);
});

test('taking consent back drops what was waiting', async () => {
  const { analytics, sent } = setup();
  analytics.setConsent('granted');
  analytics.track('paywall_view');
  analytics.setConsent('denied');
  await analytics.flush();
  assert.equal(analytics.pending(), 0);
  assert.equal(sent.length, 0);
});

test('offline or a failed send keeps events for later, up to a limit', async () => {
  const offline = setup({ offline: true });
  offline.analytics.setConsent('granted');
  offline.analytics.track('paywall_view');
  await offline.analytics.flush();
  assert.equal(offline.sent.length, 0);
  assert.equal(offline.analytics.pending(), 1);
  offline.state.offline = false;
  await offline.analytics.flush();
  assert.equal(offline.sent.length, 1);

  const failing = setup({ fail: true });
  failing.analytics.setConsent('granted');
  for (let i = 0; i < 80; i++) failing.analytics.track('photo_open');
  await failing.analytics.flush();
  assert.ok(failing.analytics.pending() <= 50);
});

test('unlisted and non-plain properties are dropped, long text is cut', () => {
  const props = cleanProps('export_done', {
    format: 'jpg',
    preset: 'x'.repeat(100),
    seconds_since_photo: 4.6,
    filename: 'holiday.jpg',
    email: 'a@b.co',
    photo: { uri: 'file://x' },
  });
  assert.deepEqual(props, { format: 'jpg', preset: 'x'.repeat(40), seconds_since_photo: 5 });
  assert.deepEqual(cleanProps('sign_in', { method: { evil: true } }), {});
  assert.deepEqual(cleanProps('tool_export', { tool: 'batch', format: 'jpg', ok: true, names: ['a.jpg'] }), { tool: 'batch', format: 'jpg', ok: true });
  assert.deepEqual(cleanProps('ai_edit', { op: 'expand', ok: false }), { op: 'expand', ok: false });
});
