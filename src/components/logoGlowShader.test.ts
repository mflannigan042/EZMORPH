/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LOGO_GLOW_SKSL, STILL_TIME, glowUniforms } from './logoGlowShader.ts';

test('the logo light gets every input its shader declares, in order', () => {
  const declared = [...LOGO_GLOW_SKSL.matchAll(/^uniform float2? (\w+);/gm)].map((m) => m[1]);
  assert.deepEqual(Object.keys(glowUniforms(260, 260, STILL_TIME, 24)), declared);
});
