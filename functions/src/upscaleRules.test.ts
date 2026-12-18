import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_OUTPUT_PIXELS, buildUpscaleBody, cleanUpscale, factorsFor, imageFromUpscale } from './upscaleRules.js';

test('only factors whose result fits 17 megapixels are offered', () => {
  assert.deepEqual(factorsFor(1000, 1000), ['x2', 'x3', 'x4']); // 16 MP at x4
  assert.deepEqual(factorsFor(2000, 2000), ['x2']); // 16 MP at x2, 36 MP at x3
  assert.deepEqual(factorsFor(1300, 1300), ['x2', 'x3']); // 15.2 MP at x3, 27 MP at x4
  assert.deepEqual(factorsFor(1400, 1400), ['x2']); // 17.6 MP at x3 is over
  assert.deepEqual(factorsFor(3000, 2000), []); // 24 MP at x2
  assert.ok(2000 * 2000 * 4 <= MAX_OUTPUT_PIXELS);
});

test('sizes that are not whole positive numbers get no factors', () => {
  for (const [w, h] of [[0, 100], [100, 0], [-5, 10], [10.5, 10], [Number.NaN, 10]]) {
    assert.deepEqual(factorsFor(w, h), []);
  }
});

const good = { image: 'AAAA', mimeType: 'image/jpeg', width: 800, height: 600, factor: 'x4' };

test('a good request is accepted as sent', () => {
  assert.deepEqual(cleanUpscale(good), { ok: true, req: good });
});

test('bad requests are refused with a message', () => {
  assert.equal(cleanUpscale(undefined).ok, false);
  assert.equal(cleanUpscale({ ...good, image: '' }).ok, false);
  assert.equal(cleanUpscale({ ...good, image: 'x'.repeat(7_000_001) }).ok, false);
  assert.equal(cleanUpscale({ ...good, mimeType: 'image/gif' }).ok, false);
  assert.equal(cleanUpscale({ ...good, factor: 'x8' }).ok, false);
  assert.equal(cleanUpscale({ ...good, width: '800' }).ok, false);
  const tooBig = cleanUpscale({ ...good, width: 3000, height: 2000, factor: 'x2' });
  assert.equal(tooBig.ok, false);
});

test('the Vertex AI request asks for an upscale at the chosen factor and a JPEG back', () => {
  const body = buildUpscaleBody('AAAA', 'x3');
  assert.equal(body.parameters.mode, 'upscale');
  assert.equal(body.parameters.upscaleConfig.upscaleFactor, 'x3');
  assert.equal(body.parameters.outputOptions.mimeType, 'image/jpeg');
  assert.equal(body.instances[0].image.bytesBase64Encoded, 'AAAA');
});

test('the picture is read from the first prediction', () => {
  assert.deepEqual(imageFromUpscale({ predictions: [{ mimeType: 'image/png', bytesBase64Encoded: 'QUJD' }] }), { mime: 'image/png', data: 'QUJD' });
  assert.deepEqual(imageFromUpscale({ predictions: [{ bytesBase64Encoded: 'QUJD' }] }), { mime: 'image/jpeg', data: 'QUJD' });
  assert.equal(imageFromUpscale({ predictions: [] }), null);
  assert.equal(imageFromUpscale({ predictions: [{ bytesBase64Encoded: '' }] }), null);
  assert.equal(imageFromUpscale({}), null);
  assert.equal(imageFromUpscale(null), null);
});
