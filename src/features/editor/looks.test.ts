/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  LOOKS,
  LOOK_CATEGORIES,
  NO_ADJUSTMENTS,
  STYLE_PRESETS,
  buildMatrix,
  categoryOfLook,
  lookAtStrength,
  looksIn,
} from './looks.ts';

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

test('vignette, sharpen, clarity and grain do not change the color matrix', () => {
  assert.deepEqual(
    buildMatrix('ember', { ...NO_ADJUSTMENTS, vignette: 80, sharpen: 60, clarity: 70, grain: 50 }),
    buildMatrix('ember', NO_ADJUSTMENTS),
  );
});

test('there are 100 filters to choose from, each with a unique id and a valid matrix', () => {
  assert.equal(LOOKS.length, 100);
  assert.equal(new Set(LOOKS.map((l) => l.id)).size, LOOKS.length);
  assert.equal(new Set(LOOKS.map((l) => l.name)).size, LOOKS.length, 'two filters share a name');
  for (const l of LOOKS) {
    assert.equal(l.matrix.length, 20, l.id);
    assert.ok(l.matrix.every(Number.isFinite), l.id);
    // Alpha is never touched.
    assert.deepEqual(l.matrix.slice(15), [0, 0, 0, 1, 0], `${l.id} changes alpha`);
  }
});

test('every filter family has looks, and every look sits in a listed family', () => {
  for (const c of LOOK_CATEGORIES) assert.ok(looksIn(c).length >= 3, `${c} has ${looksIn(c).length}`);
  for (const l of LOOKS) assert.ok((LOOK_CATEGORIES as readonly string[]).includes(l.category), l.id);
  assert.equal(categoryOfLook('ember'), 'Classic');
  assert.equal(categoryOfLook('nope'), 'Classic');
});

test('the classic looks keep their ids so saved projects open the same', () => {
  const classic = ['original', 'ember', 'tide', 'mono', 'fade', 'vivid', 'dusk', 'film', 'noir', 'golden', 'frost', 'matte', 'crisp', 'sepia', 'retro'];
  assert.deepEqual(looksIn('Classic').map((l) => l.id), classic);
});

test('retired filters leave the picker but still draw in saved projects', () => {
  const original = buildMatrix('original', NO_ADJUSTMENTS);
  for (const id of ['silver', 'harbor', 'electric', 'redwood', 'mist']) {
    assert.ok(!LOOKS.some((l) => l.id === id), `${id} is still offered`);
    assert.notDeepEqual(buildMatrix(id, NO_ADJUSTMENTS), original, `${id} no longer draws`);
  }
});

test('filters actually change the picture, and mono filters drain the colour', () => {
  const sample = [0.7, 0.4, 0.2];
  for (const l of LOOKS.filter((x) => x.id !== 'original')) {
    const out = apply(l.matrix, sample);
    assert.ok(out.some((v, i) => Math.abs(v - sample[i]) > 0.005), `${l.id} does nothing`);
  }
  const [r, g, b] = apply(buildMatrix('ink', NO_ADJUSTMENTS), sample);
  assert.ok(Math.abs(r - g) < 0.05 && Math.abs(g - b) < 0.05, 'Ink is not grey');
});

test('a duotone maps black and white onto its two colours', () => {
  const m = buildMatrix('midnight-teal', NO_ADJUSTMENTS);
  const black = apply(m, [0, 0, 0]);
  const white = apply(m, [1, 1, 1]);
  close(black.map((v) => Math.round(v * 255)), [4, 22, 28]);
  close(white.map((v) => Math.round(v * 255)), [159, 232, 242]);
});

test('filter strength blends from none to all of the look', () => {
  const ember = LOOKS.find((l) => l.id === 'ember')!.matrix;
  close(apply(lookAtStrength(ember, 0), [0.2, 0.5, 0.9]), [0.2, 0.5, 0.9]);
  close(apply(lookAtStrength(ember, 100), [0.2, 0.5, 0.9]), apply(ember, [0.2, 0.5, 0.9]));
  const half = apply(lookAtStrength(ember, 50), [0.2, 0.5, 0.9]);
  const full = apply(ember, [0.2, 0.5, 0.9]);
  half.forEach((v, i) => assert.ok(Math.abs(v - (0.2 + 0.3 * i) ) >= 0 && Math.abs(v - [0.2, 0.5, 0.9][i]) < Math.abs(full[i] - [0.2, 0.5, 0.9][i]) + 1e-9));
  close(buildMatrix('ember', NO_ADJUSTMENTS, 0), buildMatrix('original', NO_ADJUSTMENTS));
});

test('exposure scales light like stops: full exposure is +1.5 stops, and it keeps black black', () => {
  const up = apply(buildMatrix('original', { ...NO_ADJUSTMENTS, exposure: 100 }), [0.2, 0.2, 0.2]);
  close(up, [0.2 * Math.pow(2, 1.5), 0.2 * Math.pow(2, 1.5), 0.2 * Math.pow(2, 1.5)]);
  const down = apply(buildMatrix('original', { ...NO_ADJUSTMENTS, exposure: -100 }), [0.8, 0.8, 0.8]);
  assert.ok(down[0] < 0.8 / 2.5);
  close(apply(buildMatrix('original', { ...NO_ADJUSTMENTS, exposure: 100 }), [0, 0, 0]), [0, 0, 0]);
});

test('every style preset names a real look and real sliders', () => {
  const ids = new Set(LOOKS.map((l) => l.id));
  assert.ok(STYLE_PRESETS.length >= 10);
  for (const p of STYLE_PRESETS) {
    assert.ok(ids.has(p.look), `${p.id} uses missing look ${p.look}`);
    for (const k of Object.keys(p.adj)) assert.ok(k in NO_ADJUSTMENTS, `${p.id} sets unknown slider ${k}`);
  }
  assert.equal(new Set(STYLE_PRESETS.map((p) => p.id)).size, STYLE_PRESETS.length);
});
