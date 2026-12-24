/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { moveCell } from './cellMovement.ts';

const cells = [
  { id: 'photo-a', image: 'A' },
  { id: 'empty-cell', image: null },
  { id: 'photo-b', image: 'B' },
];

test('moving to an occupied cell swaps the photos without mutating the source array', () => {
  const moved = moveCell(cells, 'photo-a', 'photo-b');
  assert.deepEqual(moved.map((cell) => cell.image), ['B', null, 'A']);
  assert.deepEqual(cells.map((cell) => cell.image), ['A', null, 'B']);
  assert.notEqual(moved, cells);
});

test('moving to an empty cell leaves the source cell empty', () => {
  const moved = moveCell(cells, 'photo-a', 'empty-cell');
  assert.deepEqual(moved.map((cell) => cell.image), [null, 'A', 'B']);
});

test('unknown or unchanged cell ids are no-ops', () => {
  assert.equal(moveCell(cells, 'photo-a', 'photo-a'), cells);
  assert.equal(moveCell(cells, 'missing', 'photo-a'), cells);
});
