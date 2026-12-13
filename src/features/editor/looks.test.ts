/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NO_ADJUSTMENTS, buildMatrix } from './looks.ts';

/** Apply a 4x5 color matrix to an opaque RGB color (0..1). */
const apply = (m: number[], [r, g, b]: number[]) =>
  [0, 1, 2].map((i) => m[i * 5] * r + m[i * 5 + 1] * g + m[i * 5 + 2] * b + m[i * 5 + 3] + m[i * 5 + 4]);

const close = (a: number[], b: number[]) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} vs ${b}`));

test('no look and no adjustments leaves colors alone', () => {
  close(apply(buildMatrix('original', NO_ADJUSTMENTS), [0.2, 0.5, 0.9]), [0.2, 0.5, 0.9]);
});

test('fade lifts black and keeps white', () => {
  const m = buildMatrix('original', { ...NO_ADJUSTMENTS, fade: 100 });
  const [black] = apply(m, [0, 0, 0]);
  assert.ok(black > 0.1 && black < 0.2, `black became ${black}`);
  close(apply(m, [1, 1, 1]), [1, 1, 1]);
});

test('tint pushes gray toward magenta or green', () => {
  const [r, g, b] = apply(buildMatrix('original', { ...NO_ADJUSTMENTS, tint: 100 }), [0.5, 0.5, 0.5]);
  assert.ok(r > 0.5 && b > 0.5 && g < 0.5);
  const [, g2] = apply(buildMatrix('original', { ...NO_ADJUSTMENTS, tint: -100 }), [0.5, 0.5, 0.5]);
  assert.ok(g2 > 0.5);
});

test('vignette and sharpen do not change the color matrix', () => {
  assert.deepEqual(
    buildMatrix('ember', { ...NO_ADJUSTMENTS, vignette: 80, sharpen: 60 }),
    buildMatrix('ember', NO_ADJUSTMENTS),
  );
});
