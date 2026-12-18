/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closestAspect } from './aspect.ts';

test('exact shapes map to themselves', () => {
  assert.equal(closestAspect(1080, 1080), '1:1');
  assert.equal(closestAspect(1080, 1350), '4:5');
  assert.equal(closestAspect(1920, 1080), '16:9');
  assert.equal(closestAspect(1080, 1920), '9:16');
});

test('odd sizes pick the nearest shape', () => {
  assert.equal(closestAspect(4000, 3000), '4:3');
  assert.equal(closestAspect(1500, 500), '16:9'); // LinkedIn-style banners are wider than anything offered
  assert.equal(closestAspect(500, 3000), '9:16');
  assert.equal(closestAspect(1000, 1010), '1:1');
});

test('zero or tiny sizes never throw', () => {
  assert.equal(closestAspect(0, 0), '1:1');
});
