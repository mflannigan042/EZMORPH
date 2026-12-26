/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LIMIT, applyPatch, droppedRefs, redoStep, undoStep, type History } from './history.ts';

type Doc = { a: number; b: string };
const start: History<Doc> = { past: [], present: { a: 0, b: 'x' }, future: [] };

test('a patch adds an undo step and undo/redo walk it back and forth', () => {
  const edited = applyPatch(start, { a: 1 }, false);
  assert.deepEqual(edited.present, { a: 1, b: 'x' });
  const undone = undoStep(edited);
  assert.deepEqual(undone.present, start.present);
  assert.deepEqual(redoStep(undone).present, { a: 1, b: 'x' });
});

test('merged patches (a slider drag) undo in one step', () => {
  let h = applyPatch(start, { a: 1 }, false);
  h = applyPatch(h, { a: 2 }, true);
  h = applyPatch(h, { a: 3 }, true);
  assert.equal(h.past.length, 1);
  assert.deepEqual(undoStep(h).present, start.present);
});

test('a new edit clears redo', () => {
  const undone = undoStep(applyPatch(start, { a: 1 }, false));
  assert.equal(undone.future.length, 1);
  assert.equal(applyPatch(undone, { b: 'y' }, false).future.length, 0);
});

test('undo and redo do nothing at the ends', () => {
  assert.equal(undoStep(start), start);
  assert.equal(redoStep(start), start);
});

test('history keeps at most LIMIT steps', () => {
  let h = start;
  for (let i = 1; i <= LIMIT + 10; i++) h = applyPatch(h, { a: i }, false);
  assert.equal(h.past.length, LIMIT);
  assert.equal(h.past[0].a, 10);
});

test('droppedRefs names only what no undo step holds any more', () => {
  const refs = (v: { ids: string[] }) => v.ids;
  const before = { past: [{ ids: ['a'] }], present: { ids: ['a', 'b'] }, future: [] };
  assert.deepEqual(droppedRefs(before, { past: [], present: { ids: ['a'] }, future: [] }, refs), ['b']);
  assert.deepEqual(droppedRefs(before, applyPatch(before, { ids: [] }, false), refs), []);
});
