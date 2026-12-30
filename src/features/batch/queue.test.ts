/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_BATCH,
  addToQueue,
  fromPicked,
  markDone,
  markFailed,
  markWorking,
  nextQueued,
  percentOf,
  removeFromQueue,
  skipQueued,
  summary,
  type BatchItem,
} from './queue.ts';

const photo = (id: string, skipped: string | null = null) => ({
  id,
  uri: `blob:${id}`,
  name: `${id}.jpg`,
  width: null,
  height: null,
  skipped,
});

const item = (id: string, status: BatchItem['status'] = 'queued'): BatchItem => ({
  id,
  name: `${id}.jpg`,
  status,
  inBytes: null,
  outBytes: null,
  reason: null,
});

test('fromPicked starts skipped photos as skipped with their reason', () => {
  const items = fromPicked([photo('a'), photo('b', 'Too big'), photo('c')]);
  assert.deepEqual(
    items.map((i) => [i.id, i.status, i.reason]),
    [
      ['a', 'queued', null],
      ['b', 'skipped', 'Too big'],
      ['c', 'queued', null],
    ],
  );
  assert.equal(items[1].name, 'b.jpg');
});

test('nextQueued skips everything that is not queued, and is null when nothing is left', () => {
  const items = [item('a', 'done'), item('b', 'skipped'), item('c', 'working'), item('d'), item('e')];
  assert.equal(nextQueued(items)?.id, 'd');
  assert.equal(nextQueued([item('a', 'failed')]), null);
  assert.equal(nextQueued([]), null);
});

test('markWorking, markDone and markFailed change only their own item', () => {
  const items = [item('a'), item('b'), item('c')];
  const working = markWorking(items, 'b');
  assert.deepEqual(working.map((i) => i.status), ['queued', 'working', 'queued']);
  const done = markDone(working, 'b', 4_000_000, 600_000);
  assert.deepEqual(done[1], { ...items[1], status: 'done', inBytes: 4_000_000, outBytes: 600_000 });
  const failed = markFailed(done, 'c', 'Could not read this photo.');
  assert.equal(failed[2].status, 'failed');
  assert.equal(failed[2].reason, 'Could not read this photo.');
  assert.deepEqual(failed[0], items[0]);
  assert.deepEqual(failed[1], done[1]);
  assert.notEqual(items[2].status, 'failed', 'input is not mutated');
});

test('skipQueued marks only waiting photos', () => {
  const items = [item('a', 'done'), item('b'), item('c', 'failed'), item('d')];
  const out = skipQueued(items, 'Cancelled');
  assert.deepEqual(out.map((i) => [i.status, i.reason]), [
    ['done', null],
    ['skipped', 'Cancelled'],
    ['failed', null],
    ['skipped', 'Cancelled'],
  ]);
});

test('summary counts, sums and what was processed', () => {
  let items = [item('a'), item('b'), item('c'), item('d'), item('e', 'skipped')];
  assert.equal(summary(items).processed, 0);
  items = markDone(items, 'a', 1000, 400);
  items = markDone(items, 'b', 3000, 600);
  const s = summary(items);
  assert.deepEqual(
    [s.total, s.done, s.failed, s.skipped, s.processed, s.inBytes, s.outBytes],
    [5, 2, 0, 1, 2, 4000, 1000],
  );
  items = markFailed(items, 'c', 'x');
  items = skipQueued(items, 'Cancelled');
  const end = summary(items);
  assert.deepEqual([end.done, end.failed, end.skipped, end.processed], [2, 1, 2, 3]);
});

test('Photos the picker skipped are not progress', () => {
  const items = [item('a', 'skipped'), item('b', 'skipped'), item('c')];
  assert.equal(summary(items).processed, 0);
  assert.equal(summary(markDone(items, 'c', 10, 5)).processed, 1);
});

test('summary of an empty queue is all zeros', () => {
  assert.deepEqual(summary([]), { total: 0, done: 0, failed: 0, skipped: 0, processed: 0, inBytes: 0, outBytes: 0 });
});

test('percentOf is a share of the run, between 0 and 100', () => {
  assert.equal(percentOf(0, 0), 0);
  assert.equal(percentOf(0, 4), 0);
  assert.equal(percentOf(1, 4), 25);
  assert.equal(percentOf(4, 4), 100);
  assert.equal(percentOf(7, 4), 100);
});

test('Totals compare like with like when an input size is unknown', () => {
  let items = [item('a'), item('b')];
  items = markDone(items, 'a', null, 500);
  items = markDone(items, 'b', 2000, 300);
  const s = summary(items);
  assert.equal(s.inBytes, 2000);
  assert.equal(s.outBytes, 300);
});

test('The queue holds at most MAX_BATCH photos and says how many were left out', () => {
  assert.equal(MAX_BATCH, 50);
  const first = Array.from({ length: 45 }, (_, i) => item(`a${i}`));
  const more = Array.from({ length: 10 }, (_, i) => item(`b${i}`));
  const r = addToQueue(first, more);
  assert.equal(r.items.length, MAX_BATCH);
  assert.equal(r.dropped, 5);
  assert.equal(r.items[49].id, 'b4');
  assert.deepEqual(addToQueue([], [item('x')]), { items: [item('x')], dropped: 0 });
  assert.equal(addToQueue(first.concat(more).slice(0, 50), [item('z')]).dropped, 1);
});

test('a smaller plan takes fewer photos, and never throws out ones already there', () => {
  const some = (n: number) => Array.from({ length: n }, (_, i) => item(`c${i}`));
  const free = addToQueue([], some(11), 10);
  assert.deepEqual([free.items.length, free.dropped], [10, 1]);
  const after = addToQueue(some(20), [item('z')], 10);
  assert.deepEqual([after.items.length, after.dropped], [20, 1]);
  assert.equal(addToQueue([], some(60), 500).items.length, MAX_BATCH);
});

test('removeFromQueue takes out one photo and leaves the rest in order', () => {
  const items = [item('a'), item('b', 'skipped'), item('c')];
  assert.deepEqual(removeFromQueue(items, 'b').map((i) => i.id), ['a', 'c']);
  assert.deepEqual(removeFromQueue(items, 'zzz'), items);
  assert.equal(items.length, 3, 'input is not mutated');
});
