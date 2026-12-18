import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isNetworkNoise, scrubBreadcrumb, scrubEvent, scrubText, scrubUrl, type ScrubbableEvent } from './scrub.ts';

test('emails and phone numbers are replaced in text', () => {
  assert.equal(scrubText('Sign-in failed for jane.doe@example.com'), 'Sign-in failed for [email]');
  assert.equal(scrubText('Code sent to +1 (612) 555-0134 failed'), 'Code sent to [phone] failed');
  assert.equal(scrubText('612-555-0134'), '[phone]');
  assert.equal(scrubText('Failed at line 1234567 of 9'), 'Failed at line 1234567 of 9');
});

test('encoded photos never leave the device', () => {
  const blob = 'A'.repeat(400);
  assert.equal(scrubText(`bad payload ${blob} end`), 'bad payload [file] end');
  assert.equal(scrubText('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), '[file]');
});

test('addresses lose their query and fragment', () => {
  assert.equal(
    scrubUrl('https://ezmorph.app/sign-in?apiKey=AIza123&oobCode=secret&mode=signIn#frag'),
    'https://ezmorph.app/sign-in',
  );
  assert.equal(scrubText('GET https://ezmorph.app/x?oobCode=secret failed'), 'GET https://ezmorph.app/x failed');
});

test('an event keeps the error and the account ID and nothing else personal', () => {
  const event = scrubEvent({
    message: 'boom for a@b.co',
    user: { id: 'uid123', email: 'a@b.co', username: 'jane', ip_address: '1.2.3.4' },
    request: {
      url: 'https://ezmorph.app/paywall?checkout=success&session=abc',
      cookies: { a: 'b' },
      headers: { authorization: 'Bearer x' },
      data: 'body',
      query_string: 'session=abc',
    },
    exception: { values: [{ type: 'Error', value: 'cannot read for +16125550134' }] },
    extra: { photo: 'x' },
    tags: { area: 'export' },
  });
  assert.deepEqual(event.user, { id: 'uid123' });
  assert.deepEqual(event.request, { url: 'https://ezmorph.app/paywall' });
  assert.equal(event.message, 'boom for [email]');
  assert.equal(event.exception?.values?.[0].value, 'cannot read for [phone]');
  assert.equal(event.exception?.values?.[0].type, 'Error');
  assert.equal('extra' in event, false);
  assert.deepEqual(event.tags, { area: 'export' });
});

test('an event without a user or request stays that way', () => {
  const event = scrubEvent<ScrubbableEvent>({ message: 'x' });
  assert.equal(event.user, undefined);
  assert.equal(event.request, undefined);
});

test('breadcrumbs keep how a request went, not what it carried', () => {
  assert.equal(scrubBreadcrumb({ category: 'console', message: 'user email a@b.co' }), null);
  const crumb = scrubBreadcrumb({
    category: 'fetch',
    message: 'sent to a@b.co',
    data: { url: 'https://x.test/aiEdit?token=abc', method: 'POST', status_code: 500, request_body: 'AAAA', headers: { a: 'b' } },
  });
  assert.deepEqual(crumb, {
    category: 'fetch',
    message: 'sent to [email]',
    data: { url: 'https://x.test/aiEdit', method: 'POST', status_code: 500 },
  });
});

test('connection failures are not worth a report', () => {
  assert.equal(isNetworkNoise(new TypeError('Network request failed')), true);
  assert.equal(isNetworkNoise(new TypeError('Failed to fetch')), true);
  assert.equal(isNetworkNoise({ code: 'auth/network-request-failed' }), true);
  assert.equal(isNetworkNoise({ code: 'functions/unavailable' }), true);
  assert.equal(isNetworkNoise(new Error('Rendering failed')), false);
  assert.equal(isNetworkNoise(null), false);
});
