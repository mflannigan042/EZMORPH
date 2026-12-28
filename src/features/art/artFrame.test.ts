/// <reference types="node" />
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { BG_SHAPES } from '../background/shape.ts';
import { THEMED_FRAMES } from '../editor/themedFrames.ts';
import { artFrame } from './artFrame.ts';
import { ART_FRAMES, artOf } from './artFrames.ts';

const area = (p: { x: number; y: number }[]) => Math.abs((p[1].x - p[0].x) * (p[2].y - p[0].y) - (p[2].x - p[0].x) * (p[1].y - p[0].y)) / 2;

test('every picture border is laid on every shape, soundly and quickly', () => {
  for (const { id: shape } of BG_SHAPES) {
    for (const { id } of ART_FRAMES) {
      const where = `${id} on ${shape}`;
      const big = artFrame(id, 1080, 1350, 108, shape)!;
      const small = artFrame(id, 270, 337.5, 27, shape)!;
      assert.equal(big.strips.length, small.strips.length, `${where} is another picture at a smaller size`);
      assert.equal(big.stamps.length, small.stamps.length, where);
      assert.ok(big.strips.length + big.stamps.length > 0 || big.surface, `${where} is empty`);
      const points = big.strips.flatMap((s) => s.points);
      assert.ok(points.length < 9000, `${where} has ${points.length} points`);
      for (const s of big.strips) {
        assert.equal(s.points.length, s.across.length);
        assert.ok(s.indices.every((i) => i >= 0 && i < s.points.length) && s.points.length < 65536, where);
        for (const p of [...s.points, ...s.across]) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), where);
        for (const p of s.points) assert.ok(p.x > -1 && p.x < 1081 && p.y > -1 && p.y < 1351, `${where} leaves the canvas at ${p.x},${p.y}`);
      }
      for (const s of big.stamps) assert.ok([s.x, s.y, s.w, s.h, s.turn].every(Number.isFinite) && s.x >= 0 && s.x <= 1080 && s.y >= 0 && s.y <= 1350, where);
      assert.ok(big.band.startsWith('M') && !/NaN|Infinity/.test(big.band + big.outline + big.joints), where);
    }
  }
  assert.equal(artFrame('paisley', 1080, 1350, 0, 'full'), null);
  assert.equal(artFrame('brick', 1080, 1350, 50, 'full'), null);
});

test('around the canvas the sides meet in the corners and fill the band once', () => {
  for (const id of ['rustic-planks', 'cabin-wood', 'paisley']) {
    const [W, H, t] = [1000, 800, 100];
    const { strips } = artFrame(id, W, H, t, 'full')!;
    assert.equal(strips.length, 4);
    let covered = 0;
    for (const s of strips) for (let i = 0; i < s.indices.length; i += 3) covered += area([0, 1, 2].map((k) => s.points[s.indices[i + k]]));
    const band = W * H - (W - 2 * t) * (H - 2 * t);
    assert.ok(covered >= band * 0.999 && covered < band * 1.04, `${id}: ${covered} of ${band}`);
  }
});

test('a border with flowers has one on every corner and a whole number between', () => {
  const t = 100;
  const frame = artFrame('paisley', 1000, 800, t, 'full')!;
  assert.deepEqual(frame.stamps.map((s) => [Math.round(s.x), Math.round(s.y)]), [[33, 33], [967, 33], [967, 767], [33, 767]]);
  // The heart's dip gets one too, and each of the star's five.
  assert.equal(artFrame('paisley', 1000, 1000, t, 'heart')!.stamps.length, 5);
  assert.equal(artFrame('paisley', 1000, 1000, t, 'star')!.stamps.length, 10);
});

test('ids are not shared with the drawn borders, and every picture is in the app', () => {
  const ids = [...ART_FRAMES, ...THEMED_FRAMES].map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const art of new Set(ART_FRAMES.flatMap(artOf))) assert.ok(existsSync(new URL(`../../../assets/images/art-${art}.webp`, import.meta.url)), art);
});
