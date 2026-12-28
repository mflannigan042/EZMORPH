/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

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
