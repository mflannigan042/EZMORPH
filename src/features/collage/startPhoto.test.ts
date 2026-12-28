/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fillCells, wantsStart } from './startPhoto.ts';

const cell = (id: string, image: unknown = id) => ({ id, image });

test('the current photo starts an empty collage, and is brought up to date while it is alone', () => {
  const last = { key: 'a1', cell: 'c0' };
  assert.ok(wantsStart([], null, 'a1'));
  assert.ok(!wantsStart([cell('c0'), cell('c1', null)], last, 'a1'), 'nothing changed');
  assert.ok(wantsStart([cell('c0'), cell('c1', null)], last, 'a2'), 'edited since');
  assert.ok(!wantsStart([cell('c0'), cell('c1')], last, 'a2'), 'a collage with other photos is left alone');
  assert.ok(!wantsStart([cell('c5'), cell('c1', null)], last, 'a2'), 'it was taken out');
  assert.ok(!wantsStart([cell('c0'), cell('c1', null)], null, 'a2'), 'the collage did not start from it');
});

test('new photos fill the empty cells first, then get their own', () => {
  const ids = (cells: { id: string; image: unknown }[]) => cells.map((c) => `${c.id}:${c.image}`);
  assert.deepEqual(ids(fillCells([cell('a'), cell('b', null)], [cell('x'), cell('y')], 9)), ['a:a', 'b:x', 'y:y']);
  assert.deepEqual(ids(fillCells([cell('a', null), cell('b', null)], [cell('x')], 9, 'b')), ['a:null', 'b:x']);
  assert.deepEqual(ids(fillCells([cell('a'), cell('b', null)], [cell('bad', null), cell('x')], 9)), ['a:a', 'b:x']);
  assert.deepEqual(ids(fillCells([], [cell('x'), cell('bad', null)], 9)), ['x:x', 'bad:null']);
  assert.equal(fillCells([cell('a')], [cell('x'), cell('y'), cell('z')], 3).length, 3);
});
