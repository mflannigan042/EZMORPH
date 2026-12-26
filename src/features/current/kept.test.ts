import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keptEntry, setKept, setKeptOwner } from './kept.ts';

test('a value stays until a different person signs in', () => {
  setKeptOwner('a');
  setKept('k', 1, 2);
  setKept<number>('k', 1, (n) => n + 1);
  assert.equal(keptEntry('k', 1).value, 3);
  setKeptOwner('a');
  assert.equal(keptEntry('k', 1).value, 3);
  setKeptOwner(null);
  assert.equal(keptEntry('k', 1).value, 1);
});

test('listeners hear changes only', () => {
  let heard = 0;
  keptEntry('l', 'x').listeners.add(() => heard++);
  setKept('l', 'x', 'x');
  setKept('l', 'x', 'y');
  assert.equal(heard, 1);
});
