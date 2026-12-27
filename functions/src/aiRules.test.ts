import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  AI_OPS,
  SLOT_TTL_MS,
  buildEditBody,
  buildPrompt,
  geminiFailure,
  imageFromResponse,
  liveSlots,
  monthKey,
  refusalMessage,
  settleEdit,
  takeEdit,
  usageFor,
} from './aiRules.js';
import { PLAN_LIMITS, limitsFor } from './plans.js';

test('each plan has its own monthly allowance and number of edits at once', () => {
  assert.deepEqual(PLAN_LIMITS.pro, { aiEditsPerMonth: 60, concurrentEdits: 2 });
  assert.deepEqual(PLAN_LIMITS.ultimate, { aiEditsPerMonth: 150, concurrentEdits: 4 });
  assert.deepEqual(PLAN_LIMITS.max, { aiEditsPerMonth: 500, concurrentEdits: 8 });
});

test('a plan we no longer sell, or none, gets the Pro limits', () => {
  for (const old of ['monthly', 'yearly', 'lifetime', '', null, undefined]) assert.deepEqual(limitsFor(old), PLAN_LIMITS.pro);
  assert.deepEqual(limitsFor('max'), PLAN_LIMITS.max);
  assert.deepEqual(limitsFor('toString'), PLAN_LIMITS.pro);
});

test('months are UTC and reset the count', () => {
  assert.equal(monthKey(new Date('2026-12-31T23:59:59Z')), '2026-12');
  assert.equal(monthKey(new Date('2027-01-01T00:00:00Z')), '2027-01');
  assert.deepEqual(usageFor({ month: '2026-12', used: 7 }, '2027-01'), { month: '2027-01', used: 0 });
  assert.deepEqual(usageFor(undefined, '2027-01'), { month: '2027-01', used: 0 });
});

const LIMITS = { aiEditsPerMonth: 5, concurrentEdits: 2 };
const T0 = 1_000_000;

test('an edit takes one from the month and a place among the running edits', () => {
  const r = takeEdit(undefined, '2026-12', T0, LIMITS);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.deepEqual(r.usage, { month: '2026-12', used: 1 });
  assert.deepEqual(r.running, [T0]);
  assert.equal(r.slot, T0);
});

test('the month runs out after the allowance, then refuses without taking anything', () => {
  let stored: { month: string; used: number; running: number[] } | undefined;
  for (let i = 1; i <= 5; i++) {
    const r = takeEdit(stored, '2026-12', T0 + i * 1000, LIMITS);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.usage.used, i);
    stored = { ...r.usage, running: [] }; // each one finished before the next began
  }
  const over = takeEdit(stored, '2026-12', T0 + 9000, LIMITS);
  assert.equal(over.ok, false);
  if (over.ok) return;
  assert.equal(over.reason, 'monthly');
  assert.equal(over.usage.used, 5);
});

test('a new month starts again at zero', () => {
  const r = takeEdit({ month: '2026-12', used: 60 }, '2027-01', T0, { aiEditsPerMonth: 60, concurrentEdits: 2 });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.usage.used, 1);
});

test('only as many edits as the plan allows run at once', () => {
  const first = takeEdit(undefined, '2026-12', T0, LIMITS);
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const second = takeEdit({ ...first.usage, running: first.running }, '2026-12', T0 + 10, LIMITS);
  assert.equal(second.ok, true);
  if (!second.ok) return;
  assert.deepEqual(second.running, [T0, T0 + 10]);
  const third = takeEdit({ ...second.usage, running: second.running }, '2026-12', T0 + 20, LIMITS);
  assert.equal(third.ok, false);
  if (third.ok) return;
  assert.equal(third.reason, 'concurrent');
  assert.equal(third.usage.used, 2); // nothing was taken
});

test('two edits that start in the same millisecond get different places', () => {
  const first = takeEdit(undefined, '2026-12', T0, LIMITS);
  if (!first.ok) throw new Error('should start');
  const second = takeEdit({ ...first.usage, running: first.running }, '2026-12', T0, LIMITS);
  if (!second.ok) throw new Error('should start');
  assert.notEqual(second.slot, first.slot);
  assert.equal(new Set(second.running).size, 2);
});

test('a place held by an edit whose function died frees itself after the time limit', () => {
  const stored = { month: '2026-12', used: 2, running: [T0, T0 + 5] };
  assert.equal(takeEdit(stored, '2026-12', T0 + 100, LIMITS).ok, false);
  assert.equal(takeEdit(stored, '2026-12', T0 + SLOT_TTL_MS + 1, LIMITS).ok, true);
  assert.deepEqual(liveSlots(stored, T0 + SLOT_TTL_MS + 1), [T0 + 5]);
});

test('stored running times that are not numbers are ignored', () => {
  assert.deepEqual(liveSlots({ running: 'x' }, T0), []);
  assert.deepEqual(liveSlots({ running: [T0, 'a', null, {}] }, T0 + 1), [T0]);
  assert.deepEqual(liveSlots(undefined, T0), []);
});

test('finishing an edit frees its place and keeps the count', () => {
  const stored = { month: '2026-12', used: 3, running: [T0, T0 + 5] };
  const r = settleEdit(stored, '2026-12', T0 + 50, T0, false);
  assert.deepEqual(r, { usage: { month: '2026-12', used: 3 }, running: [T0 + 5] });
});

test('a failed edit also gives its edit back, never below zero, and ignores another month', () => {
  assert.equal(settleEdit({ month: '2026-12', used: 3, running: [T0] }, '2026-12', T0 + 1, T0, true).usage.used, 2);
  assert.equal(settleEdit({ month: '2026-12', used: 0, running: [T0] }, '2026-12', T0 + 1, T0, true).usage.used, 0);
  assert.equal(settleEdit({ month: '2026-11', used: 9, running: [T0] }, '2026-12', T0 + 1, T0, true).usage.used, 0);
});

test('the refusal says what to do', () => {
  assert.match(refusalMessage('monthly', LIMITS), /all 5 AI edits for this month/);
  assert.match(refusalMessage('concurrent', { aiEditsPerMonth: 60, concurrentEdits: 2 }), /2 AI edits at a time/);
  assert.match(refusalMessage('concurrent', { aiEditsPerMonth: 60, concurrentEdits: 1 }), /1 AI edit at a time/);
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

test('only trouble that passes by itself is called busy', () => {
  for (const status of [408, 429, 500, 503]) {
    const f = geminiFailure(status, '');
    assert.equal(f.retry, true);
    assert.match(f.message, /busy/);
  }
  const cases = [
    [401, '', 'access'],
    [403, 'Vertex AI API has not been used in project', 'access'],
    [403, 'This API method requires billing to be enabled', 'billing'],
    [402, '', 'billing'],
    [429, 'Rate limit exceeded for model x (limit: 0 requests per day on Free Tier).', 'billing'],
    [404, '', 'model'],
    [400, 'Invalid aspect_ratio', 'request'],
  ] as const;
  for (const [status, body, cause] of cases) {
    const f = geminiFailure(status, body);
    assert.equal(f.cause, cause);
    assert.equal(f.retry, false);
    assert.doesNotMatch(f.message, /busy/);
    assert.match(f.message, /weren’t charged/);
  }
});

test('the edit request sends the photo and shape, and tells Google not to store it', () => {
  const b = buildEditBody('m', 'remove', 'the car', 'AAAA', 'image/jpeg', '4:5');
  assert.equal(b.store, false);
  assert.equal(b.model, 'm');
  assert.deepEqual(b.input[1], { type: 'image', mime_type: 'image/jpeg', data: 'AAAA' });
  assert.deepEqual(b.response_format, [{ type: 'image', mime_type: 'image/jpeg', aspect_ratio: '4:5' }]);
});
