import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AI_OPS, buildPrompt, imageFromResponse, monthKey, monthlyLimit, refund, reserve, usageFor } from './aiRules.js';

test('allowance follows the plan, and a trial is always 5', () => {
  assert.equal(monthlyLimit('monthly', 'active'), 60);
  assert.equal(monthlyLimit('yearly', 'active'), 60);
  assert.equal(monthlyLimit('lifetime', 'lifetime'), 30);
  assert.equal(monthlyLimit('monthly', 'trialing'), 5);
  assert.equal(monthlyLimit('yearly', 'trialing'), 5);
  assert.equal(monthlyLimit('monthly', 'past_due'), 60);
});

test('months are UTC and reset the count', () => {
  assert.equal(monthKey(new Date('2026-12-31T23:59:59Z')), '2026-12');
  assert.equal(monthKey(new Date('2027-01-01T00:00:00Z')), '2027-01');
  assert.deepEqual(usageFor({ month: '2026-12', used: 7 }, '2027-01'), { month: '2027-01', used: 0 });
  assert.deepEqual(usageFor(undefined, '2027-01'), { month: '2027-01', used: 0 });
});

test('reserve counts up to the limit and then refuses', () => {
  let stored = undefined as { month: string; used: number } | undefined;
  for (let i = 1; i <= 5; i++) {
    const r = reserve(stored, '2026-12', 5);
    assert.equal(r.ok, true);
    assert.equal(r.usage.used, i);
    stored = r.usage;
  }
  const over = reserve(stored, '2026-12', 5);
  assert.equal(over.ok, false);
  assert.equal(over.usage.used, 5);
});

test('a new month starts again at zero', () => {
  const r = reserve({ month: '2026-12', used: 60 }, '2027-01', 60);
  assert.equal(r.ok, true);
  assert.equal(r.usage.used, 1);
});

test('refund gives one back, never below zero, and ignores another month', () => {
  assert.equal(refund({ month: '2026-12', used: 3 }, '2026-12').used, 2);
  assert.equal(refund({ month: '2026-12', used: 0 }, '2026-12').used, 0);
  assert.equal(refund({ month: '2026-11', used: 9 }, '2026-12').used, 0);
});

test('prompts name the request and forbid added text', () => {
  assert.match(buildPrompt('background', '  a   beach at sunset '), /to: a beach at sunset\./);
  assert.match(buildPrompt('remove', 'the red car'), /^Remove the red car from this photo/);
  assert.match(buildPrompt('expand', ''), /fills the whole frame/);
  for (const op of ['expand', 'background', 'remove', 'cutout'] as const) assert.match(buildPrompt(op, 'x'), /watermarks/);
});

test('imageFromResponse finds the model image and ignores the rest', () => {
  const body = {
    steps: [
      { type: 'user_input', content: [{ type: 'image', data: 'AAAA' }] },
      { type: 'model_output', content: [{ type: 'text', text: 'ok' }, { type: 'image', data: 'QkJC', mime_type: 'image/png' }] },
    ],
  };
  assert.deepEqual(imageFromResponse(body), { mime: 'image/png', data: 'QkJC' });
  assert.equal(imageFromResponse({ steps: [{ type: 'model_output', content: [{ type: 'text', text: 'no' }] }] }), null);
  assert.equal(imageFromResponse(null), null);
  assert.equal(imageFromResponse({}), null);
});

test('the cut-out prompt asks for one flat pure green background and an untouched subject', () => {
  const p = buildPrompt('cutout', '');
  assert.match(p, /pure bright green \(#00FF00\)/);
  assert.match(p, /uniform/);
  assert.match(p, /subject/);
});

test('every AI tool is known to the server', () => {
  assert.deepEqual([...AI_OPS].sort(), ['background', 'cutout', 'expand', 'remove']);
});
