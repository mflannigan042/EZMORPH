/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { keySplit } from './compareKey.ts';

test('arrow keys move the divider by 5 percent, up and right one way, down and left the other', () => {
  assert.equal(keySplit(0.5, 'ArrowRight'), 0.55);
  assert.equal(keySplit(0.5, 'ArrowUp'), 0.55);
  assert.equal(keySplit(0.5, 'ArrowLeft'), 0.45);
  assert.equal(keySplit(0.5, 'ArrowDown'), 0.45);
});

test('Page Up and Page Down move it by 10 percent', () => {
  assert.equal(keySplit(0.5, 'PageUp'), 0.6);
  assert.equal(keySplit(0.5, 'PageDown'), 0.4);
});

test('Home goes to the far left and End to the far right', () => {
  assert.equal(keySplit(0.5, 'Home'), 0);
  assert.equal(keySplit(0.5, 'End'), 1);
});

test('the divider stays between 0 and 1, and repeated steps do not drift', () => {
  assert.equal(keySplit(0.98, 'ArrowRight'), 1);
  assert.equal(keySplit(0.02, 'PageDown'), 0);
  let x = 0;
  for (let i = 0; i < 20; i++) x = keySplit(x, 'ArrowRight') ?? x;
  assert.equal(x, 1);
});

test('other keys are not handled', () => {
  assert.equal(keySplit(0.5, 'Enter'), null);
  assert.equal(keySplit(0.5, 'a'), null);
});
