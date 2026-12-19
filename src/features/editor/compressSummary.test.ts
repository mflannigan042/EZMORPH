/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { headlineSaving } from './compressSummary.ts';

const base = { atOriginalSize: true, originalBytes: 4_400_000, fullBytes: 2_000_000, bytes: 640_000 };

test('At Original size the saving is against the original file', () => {
  assert.deepEqual(headlineSaving(base), { label: '−85%', against: 'your original file' });
});

test('At another size the saving is against full quality', () => {
  assert.deepEqual(headlineSaving({ ...base, atOriginalSize: false }), { label: '−68%', against: 'full quality' });
});

test('Without the original file size, Original size falls back to full quality', () => {
  assert.deepEqual(headlineSaving({ ...base, originalBytes: null }), { label: '−68%', against: 'full quality' });
});

test('Nothing to compare with gives no percentage', () => {
  assert.equal(headlineSaving({ ...base, atOriginalSize: false, fullBytes: null }), null);
  assert.equal(headlineSaving({ ...base, originalBytes: null, fullBytes: null }), null);
});

test('A bigger new file reads as larger', () => {
  assert.deepEqual(headlineSaving({ ...base, bytes: 5_280_000 }), { label: '+20% larger', against: 'your original file' });
});
