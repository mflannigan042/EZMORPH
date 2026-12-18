import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MAX_NOTE_CHARS, MAX_REPORTS_PER_DAY, cleanReport, dayKey, reserveReport } from './reportRules.js';

test('a good report is kept, and the note is tidied and cut to length', () => {
  const r = cleanReport({ op: 'remove', reason: 'sexual', note: '  it   showed\nsomething  ' });
  assert.deepEqual(r, { ok: true, report: { op: 'remove', reason: 'sexual', note: 'it showed something' } });
  const long = cleanReport({ op: 'expand', reason: 'other', note: 'x'.repeat(MAX_NOTE_CHARS + 50) });
  assert.equal(long.ok && long.report.note.length, MAX_NOTE_CHARS);
});

test('the note is optional', () => {
  const r = cleanReport({ op: 'background', reason: 'harmful' });
  assert.deepEqual(r, { ok: true, report: { op: 'background', reason: 'harmful', note: '' } });
});

test('unknown tools, unknown reasons and non-text notes are refused', () => {
  assert.equal(cleanReport({ op: 'draw', reason: 'other' }).ok, false);
  assert.equal(cleanReport({ op: 'expand', reason: 'spam' }).ok, false);
  assert.equal(cleanReport({ op: 'expand', reason: 'other', note: 42 }).ok, false);
  assert.equal(cleanReport(undefined).ok, false);
  assert.equal(cleanReport('hello').ok, false);
});

test('days are UTC and the daily limit resets', () => {
  assert.equal(dayKey(new Date('2026-12-18T23:59:59Z')), '2026-12-18');
  assert.equal(dayKey(new Date('2026-12-19T00:00:00Z')), '2026-12-19');
  let stored: { day: string; count: number } | undefined;
  for (let i = 1; i <= MAX_REPORTS_PER_DAY; i++) {
    const r = reserveReport(stored, '2026-12-18');
    assert.equal(r.ok, true);
    assert.equal(r.count.count, i);
    stored = r.count;
  }
  assert.equal(reserveReport(stored, '2026-12-18').ok, false);
  assert.deepEqual(reserveReport(stored, '2026-12-19'), { ok: true, count: { day: '2026-12-19', count: 1 } });
});
