/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { RECENT_LIMIT, recentExports } from './recents.ts';
import type { ProjectMeta } from './types.ts';

const project = (id: string, updatedAt: number, exportedAt?: number): ProjectMeta => ({
  id,
  createdAt: 0,
  updatedAt,
  thumb: null,
  label: id,
  ...(exportedAt === undefined ? {} : { exportedAt }),
});

test('only exported projects are listed, newest export first', () => {
  const list = [project('a', 50, 10), project('b', 40), project('c', 30, 30), project('d', 20, 20)];
  assert.deepEqual(recentExports(list).map((p) => p.id), ['c', 'd', 'a']);
});

test('ordered by when it was exported, not when it was last edited', () => {
  const list = [project('edited-later', 999, 1), project('exported-later', 1, 2)];
  assert.deepEqual(recentExports(list).map((p) => p.id), ['exported-later', 'edited-later']);
});

test('capped at 12 and does not change the list it was given', () => {
  const list = Array.from({ length: 15 }, (_, i) => project(`p${i}`, i, i + 1));
  const recent = recentExports(list);
  assert.equal(recent.length, RECENT_LIMIT);
  assert.equal(recent[0].id, 'p14');
  assert.equal(list.length, 15);
  assert.equal(list[0].id, 'p0');
});

test('no exports gives an empty list', () => {
  assert.deepEqual(recentExports([project('a', 1), project('b', 2)]), []);
});
