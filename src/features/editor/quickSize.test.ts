/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { QUICK, nextBudget, quickScale } from './quickSize.ts';

test('a slow device settles on a small picture and a quick one on a full one', () => {
  const settle = (msPerPixel: number) => {
    let budget: number = QUICK.first;
    for (let i = 0; i < 20; i++) budget = nextBudget(budget, budget * msPerPixel);
    return budget;
  };
  assert.equal(settle(0.001), QUICK.least);
  assert.equal(settle(0.000001), QUICK.most);
  // In between it stops changing, so the picture doesn't flicker between sizes.
  const middle = settle(0.0001);
  assert.equal(nextBudget(middle, middle * 0.0001), middle);
});

test('the quick picture has the wanted number of pixels and is never enlarged', () => {
  assert.equal(quickScale(100_000, 260_000), 1);
  assert.ok(Math.abs(1_000_000 * quickScale(1_000_000, 250_000) ** 2 - 250_000) < 1);
});
