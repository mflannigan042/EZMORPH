/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BG_SHAPES, shapeExtent } from './shape.ts';
import { trackFor } from './shapeTrack.ts';

test('a full background has no outline to follow', () => assert.equal(trackFor('full', 400, 400), null));

test('on a circle every spot is the asked depth inside the edge and points at the middle', () => {
  const track = trackFor('circle', 400, 400)!;
  const r = track.length / (2 * Math.PI);
  const spots = track.spots(20, 30, true);
  assert.equal(spots.length % 2, 0);
  for (const p of spots) {
    assert.ok(Math.abs(Math.hypot(p.x - 200, p.y - 200) - (r - 20)) < 0.5);
    const a = (p.turn * Math.PI) / 180;
    const [dx, dy] = [200 - p.x, 200 - p.y];
    assert.ok(Math.abs((Math.sin(a) * dx - Math.cos(a) * dy) / Math.hypot(dx, dy) - 1) < 0.01);
  }
});

test('corners are found, and a point never crosses to the other side of a narrow tip', () => {
  assert.equal(trackFor('square', 400, 400)!.corners.length, 4);
  assert.equal(trackFor('triangle', 400, 400)!.corners.length, 3);
  const star = trackFor('star', 400, 400)!;
  assert.equal(star.corners.length, 5);
  const tip = star.at(star.corners[0] + 4, 0);
  const deep = star.at(star.corners[0] + 4, 60);
  assert.ok(Math.hypot(tip.x - deep.x, tip.y - deep.y) < 5, 'stops halfway across the tip');
});

test('the preview closes in on where each shape really is', () => {
  for (const { id } of BG_SHAPES) {
    if (id === 'full') continue;
    const at = trackFor(id, 1000, 1000)!.line(0).match(/[\d.]+/g)!.map(Number);
    const [xs, ys] = [at.filter((_, i) => i % 2 === 0), at.filter((_, i) => i % 2 === 1)];
    const room = shapeExtent(id, 1000, 1000);
    const real = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    [room.x, room.y, room.x + room.w, room.y + room.h].forEach((v, i) => assert.ok(Math.abs(v - real[i]) < 2, `${id} side ${i}: ${v} and ${real[i]}`));
  }
});
