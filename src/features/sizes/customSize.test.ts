/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clampPx, formatUnit, fromPx, parseSizeText, setSide, swapSize, toPx } from './customSize.ts';

test('pixels pass through exactly, so 1234 x 567 stays 1234 x 567', () => {
  assert.equal(toPx(1234, 'px', 300), 1234);
  assert.equal(toPx(567, 'px', 72), 567);
});

test('inches and centimetres become whole pixels at the chosen DPI', () => {
  assert.equal(toPx(3.6, 'in', 300), 1080);
  assert.equal(toPx(4, 'in', 150), 600);
  assert.equal(toPx(10, 'cm', 300), 1181);
  assert.equal(toPx(2.54, 'cm', 72), 72);
});

test('pixels convert back for display', () => {
  assert.equal(fromPx(1080, 'in', 300), 3.6);
  assert.equal(fromPx(72, 'cm', 72), 2.54);
  assert.equal(fromPx(900, 'px', 300), 900);
});

test('shown values keep at most two decimals and drop trailing zeros', () => {
  assert.equal(formatUnit(1080, 'in', 300), '3.6');
  assert.equal(formatUnit(1181, 'cm', 300), '10');
  assert.equal(formatUnit(1000, 'in', 300), '3.33');
  assert.equal(formatUnit(1234, 'px', 300), '1234');
});

test('typed text is read per unit and bad text is rejected', () => {
  assert.equal(parseSizeText('1234', 'px'), 1234);
  assert.equal(parseSizeText('12.7', 'px'), 13, 'pixels round');
  assert.equal(parseSizeText('3.5', 'in'), 3.5);
  assert.equal(parseSizeText('3,5', 'cm'), 3.5, 'a comma is a decimal point');
  assert.equal(parseSizeText(' 8 ', 'in'), 8);
  assert.equal(parseSizeText('', 'in'), null);
  assert.equal(parseSizeText('abc', 'cm'), null);
  assert.equal(parseSizeText('0', 'px'), null);
  assert.equal(parseSizeText('1.2.3', 'in'), null);
});

test('sizes are held between 64 and 4096 pixels', () => {
  assert.equal(clampPx(10), 64);
  assert.equal(clampPx(99999), 4096);
  assert.equal(clampPx(1080.4), 1080);
  assert.equal(clampPx(Number.NaN), 64);
});

test('unlocked, one side changes alone', () => {
  assert.deepEqual(setSide('w', 1234, { w: 1080, h: 1350 }, null), { w: 1234, h: 1350 });
  assert.deepEqual(setSide('h', 5000, { w: 1080, h: 1350 }, null), { w: 1080, h: 4096 });
});

test('locked, the other side follows the ratio', () => {
  const ratio = 1080 / 1350;
  assert.deepEqual(setSide('w', 540, { w: 1080, h: 1350 }, ratio), { w: 540, h: 675 });
  assert.deepEqual(setSide('h', 900, { w: 1080, h: 1350 }, ratio), { w: 720, h: 900 });
});

test('locked, hitting a limit pulls the edited side back so the ratio holds', () => {
  const ratio = 0.8;
  assert.deepEqual(setSide('w', 5000, { w: 1080, h: 1350 }, ratio), { w: 3277, h: 4096 });
  assert.deepEqual(setSide('h', 10, { w: 1080, h: 1350 }, ratio), { w: 64, h: 80 });
});

test('swap turns landscape into portrait', () => {
  assert.deepEqual(swapSize({ w: 1920, h: 1080 }), { w: 1080, h: 1920 });
});
