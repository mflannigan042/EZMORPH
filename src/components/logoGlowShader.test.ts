/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LOGO_GLOW_SKSL, STILL_TIME, glowClock, glowGlsl, glowUniforms } from './logoGlowShader.ts';

test('the logo light gets every input its shader declares, in order', () => {
  const declared = [...LOGO_GLOW_SKSL.matchAll(/^uniform float2? (\w+);/gm)].map((m) => m[1]);
  assert.deepEqual(Object.keys(glowUniforms(260, 260, STILL_TIME, 24)), declared);
});

test('the browser gets the same light in its own language', () => {
  const glsl = glowGlsl();
  assert.doesNotMatch(glsl, /half|float[234]/);
  assert.match(glsl, /vec4 glow\(vec2 p\)/);
  assert.match(glsl, /void main\(\)/);
});

test('the light rests while something is being moved, and goes on without a jump', () => {
  let busy = false;
  const clock = glowClock(() => busy);
  const first = clock(1000)!;
  assert.ok(first > STILL_TIME);
  assert.equal(clock(1005), null, 'no more often than it needs');
  busy = true;
  assert.equal(clock(2000), null);
  busy = false;
  assert.ok(clock(9000)! - first <= 0.1001);
});
