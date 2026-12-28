/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSettled, springStep, waveOffset, type Spring, nearness } from './wave.ts';

test('buttons stay between 0 and the reach, and neighbors sit at different places', () => {
  for (let phase = 0; phase < 12; phase += 0.7) {
    const row = Array.from({ length: 12 }, (_, i) => waveOffset(i, phase, 16));
    assert.ok(row.every((x) => x >= 0 && x <= 16));
    assert.ok(Math.max(...row) - Math.min(...row) > 12, 'a whole wave fits the list');
  }
});

test('the spring reaches its goal and stops, also after a long pause between frames', () => {
  for (const frame of [1 / 60, 1 / 10, 3]) {
    let s: Spring = { x: 0, speed: 0 };
    for (let i = 0; i < 120; i++) s = springStep(s, 16, frame);
    assert.ok(isSettled(s, 16), `${frame}`);
  }
});

test('the button under the mouse grows most, its neighbors a little and the rest not at all', () => {
  assert.equal(nearness(0), 1);
  assert.ok(nearness(48) > 0.3 && nearness(48) < 0.7 && nearness(48) === nearness(-48));
  assert.equal(nearness(96), 0);
  assert.equal(nearness(400), 0);
});
