/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { runQueue } from './loop.ts';
import type { BatchItem } from './queue.ts';

const item = (id: string, status: BatchItem['status'] = 'queued'): BatchItem => ({
  id,
  name: `${id}.jpg`,
  status,
  inBytes: null,
  outBytes: null,
  reason: null,
});

const setup = (
  items: BatchItem[],
  process: (id: string, index: number) => Promise<{ bytes: number }>,
  cancelled = false,
  skipReason?: () => string,
) => {
  const cancel = { current: cancelled };
  const seen: string[] = [];
  const outputs: [string, number][] = [];
  let latest = items;
  const done = runQueue({
    items,
    cancel,
    process: (it, index) => {
      seen.push(`${it.id}#${index}`);
      return process(it.id, index).then((output) => ({ output, inBytes: null }));
    },
    bytesOf: (o) => o.bytes,
    failReason: (err) => (err instanceof Error ? err.message : 'failed'),
    skipReason,
    pause: async () => {},
    onItems: (next) => (latest = next),
    onOutput: (id, o) => outputs.push([id, o.bytes]),
  });
  return { cancel, seen, outputs, done, latest: () => latest };
};

test('Photos run in order and each gets its place in the batch as the index', async () => {
  const t = setup([item('a'), item('b'), item('c')], async () => ({ bytes: 10 }));
  await t.done;
  assert.deepEqual(t.seen, ['a#1', 'b#2', 'c#3']);
  assert.deepEqual(t.latest().map((i) => i.status), ['done', 'done', 'done']);
  assert.deepEqual(t.outputs, [['a', 10], ['b', 10], ['c', 10]]);
});

test('A photo that throws is marked failed with its reason and the next one still runs', async () => {
  const t = setup([item('a'), item('bad'), item('c')], async (id) => {
    if (id === 'bad') throw new Error('Could not read this photo.');
    return { bytes: 5 };
  });
  await t.done;
  assert.deepEqual(t.seen, ['a#1', 'bad#2', 'c#3']);
  const [a, bad, c] = t.latest();
  assert.equal(a.status, 'done');
  assert.equal(bad.status, 'failed');
  assert.equal(bad.reason, 'Could not read this photo.');
  assert.equal(c.status, 'done');
  assert.deepEqual(t.outputs.map(([id]) => id), ['a', 'c']);
});

test('Cancel stops after the photo in progress and skips the rest', async () => {
  let t!: ReturnType<typeof setup>;
  t = setup([item('a'), item('b'), item('c')], async (id) => {
    if (id === 'b') t.cancel.current = true;
    return { bytes: 1 };
  });
  await t.done;
  assert.deepEqual(t.seen, ['a#1', 'b#2']);
  assert.deepEqual(t.latest().map((i) => i.status), ['done', 'done', 'skipped']);
  assert.equal(t.latest()[2].reason, 'Cancelled');
});

test('A caller can say why the rest were skipped', async () => {
  let t!: ReturnType<typeof setup>;
  t = setup(
    [item('a'), item('b')],
    async () => {
      t.cancel.current = true;
      return { bytes: 1 };
    },
    false,
    () => 'Memory limit',
  );
  await t.done;
  assert.deepEqual(t.latest().map((i) => [i.status, i.reason]), [['done', null], ['skipped', 'Memory limit']]);
});

test('Cancelled before the first photo, nothing runs', async () => {
  const items = [item('a'), item('b')];
  const t = setup(items, async () => ({ bytes: 1 }), true);
  await t.done;
  assert.deepEqual(t.seen, []);
  assert.deepEqual(t.latest().map((i) => i.status), ['skipped', 'skipped']);
});

test('Photos already skipped or failed are left alone', async () => {
  const t = setup([item('x', 'skipped'), item('a'), item('y', 'failed')], async () => ({ bytes: 1 }));
  await t.done;
  assert.deepEqual(t.seen, ['a#2']);
  assert.deepEqual(t.latest().map((i) => i.status), ['skipped', 'done', 'failed']);
});
