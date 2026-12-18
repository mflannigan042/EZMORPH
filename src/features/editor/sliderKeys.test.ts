/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sliderKeyValue } from './sliderKeys.ts';

test('arrow keys move one step either way', () => {
  assert.equal(sliderKeyValue('ArrowRight', 50, 0, 100), 51);
  assert.equal(sliderKeyValue('ArrowUp', 50, 0, 100), 51);
  assert.equal(sliderKeyValue('ArrowLeft', 50, 0, 100), 49);
  assert.equal(sliderKeyValue('ArrowDown', 50, 0, 100), 49);
});

test('Page Up and Page Down move a tenth of the range', () => {
  assert.equal(sliderKeyValue('PageUp', 50, 0, 100), 60);
  assert.equal(sliderKeyValue('PageDown', 50, -100, 100), 30);
});

test('Home and End jump to the ends, and nothing goes past them', () => {
  assert.equal(sliderKeyValue('Home', 50, -100, 100), -100);
  assert.equal(sliderKeyValue('End', 50, -100, 100), 100);
  assert.equal(sliderKeyValue('ArrowRight', 100, 0, 100), 100);
  assert.equal(sliderKeyValue('ArrowLeft', 0, 0, 100), 0);
  assert.equal(sliderKeyValue('PageUp', 95, 0, 100), 100);
});

test('other keys do nothing', () => {
  for (const k of ['a', 'Tab', 'Enter', ' ']) assert.equal(sliderKeyValue(k, 5, 0, 10), null);
});

test('a page is never smaller than a step', () => {
  assert.equal(sliderKeyValue('PageUp', 0, 0, 5, 2), 2);
});
