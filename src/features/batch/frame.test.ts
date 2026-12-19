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
