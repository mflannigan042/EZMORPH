/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EXPORT_FORMAT_KEY, FALLBACK_FORMAT, PREFERENCE_KEYS, parseExportFormat } from './prefs.ts';

test('every export format round-trips through its saved text', () => {
  for (const f of ['jpg', 'webp', 'png'] as const) assert.equal(parseExportFormat(f), f);
});

test('a missing or unknown saved value falls back to JPG', () => {
  assert.equal(FALLBACK_FORMAT, 'jpg');
  for (const bad of [null, undefined, '', 'gif', 'JPG', 'png ', '{"format":"png"}']) {
    assert.equal(parseExportFormat(bad), 'jpg');
  }
});

test('Delete local data clears the format but not onboarding', () => {
  assert.ok(PREFERENCE_KEYS.includes(EXPORT_FORMAT_KEY));
  assert.ok(!PREFERENCE_KEYS.some((k) => k.includes('onboarded')));
});
