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

test('The phone panel takes 21 percent of the window and never under 140', () => {
  assert.equal(panelMaxHeightFor(844), 177);
  assert.equal(panelMaxHeightFor(1000), 210);
  assert.equal(panelMaxHeightFor(640), 140);
  assert.equal(panelMaxHeightFor(400), 140);
});
