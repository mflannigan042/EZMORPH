/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { frameFor } from './frame.ts';

const base = { presetId: 'original', fit: 'contain', background: 'blur', color: '#112233', format: 'png' } as const;

test('Original size fills the frame with the photo and draws no blurred backdrop', () => {
  const f = frameFor({ ...base });
  assert.equal(f.fit, 'cover');
  assert.equal(f.background, 'color');
});

test('Original size keeps transparency for PNG and WebP', () => {
  assert.equal(frameFor({ ...base, format: 'png' }).color, 'rgba(0,0,0,0)');
  assert.equal(frameFor({ ...base, format: 'webp' }).color, 'rgba(0,0,0,0)');
});

test('Original size puts a transparent photo on white for JPG, which has no transparency', () => {
  assert.equal(frameFor({ ...base, format: 'jpg' }).color, '#ffffff');
});

test('A chosen size uses the fit, background and color the user picked', () => {
  const f = frameFor({ ...base, presetId: 'ig-post', fit: 'contain', background: 'blur' });
  assert.deepEqual(f, { fit: 'contain', background: 'blur', color: '#112233' });
});

test('A chosen size with a transparent background stays transparent in PNG and WebP', () => {
  for (const format of ['png', 'webp'] as const) {
    const f = frameFor({ ...base, presetId: 'ig-post', background: 'transparent', format });
    assert.deepEqual(f, { fit: 'contain', background: 'transparent', color: '#112233' });
  }
});

test('A chosen size with a transparent background is filled with white in a JPG', () => {
  const f = frameFor({ ...base, presetId: 'ig-post', background: 'transparent', format: 'jpg' });
  assert.deepEqual(f, { fit: 'contain', background: 'color', color: '#ffffff' });
});

test('Stretch passes through to the frame', () => {
  assert.equal(frameFor({ ...base, presetId: 'ig-post', fit: 'stretch' }).fit, 'stretch');
});
