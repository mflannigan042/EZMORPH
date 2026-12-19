/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { layoutFor, panelMaxHeightFor, railWidthFor } from './layoutMode.ts';

test('Desktop layout is web only and starts at 960', () => {
  assert.equal(layoutFor(959, 'web'), 'phone');
  assert.equal(layoutFor(960, 'web'), 'desktop');
  assert.equal(layoutFor(1400, 'ios'), 'phone');
  assert.equal(layoutFor(1400, 'android'), 'phone');
});

test('The rail narrows below 1180', () => {
  assert.equal(railWidthFor(1179), 72);
  assert.equal(railWidthFor(1180), 232);
});

test('The phone panel takes 30 percent of the window, 26 percent when the window is under 700 tall, and never under 180', () => {
  assert.equal(panelMaxHeightFor(844), 253.2);
  assert.equal(panelMaxHeightFor(700), 210);
  assert.equal(panelMaxHeightFor(699), 699 * 0.26 > 180 ? 699 * 0.26 : 180);
  assert.equal(panelMaxHeightFor(628), 180);
  assert.equal(panelMaxHeightFor(400), 180);
});
