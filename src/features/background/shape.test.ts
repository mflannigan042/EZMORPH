/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BG_SHAPES, photoRoom, shapeBox, shapeCloseUp, shapeExtent, shapeOf, shapeOutline, shapeRoom } from './shape.ts';

test('full keeps the whole canvas and has no outline', () => {
  assert.deepEqual(shapeRoom('full', 800, 600), { x: 0, y: 0, w: 800, h: 600 });
  assert.equal(shapeOutline('full', 800, 600), null);
});

test('every shape stays on the canvas and leaves room for the photo inside it', () => {
  for (const [w, h] of [[1080, 1080], [1080, 1920], [1920, 1080]]) {
    for (const { id } of BG_SHAPES) {
      const box = shapeBox(id, w, h);
      const room = shapeRoom(id, w, h);
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= w && box.y + box.h <= h, `${id} box on ${w}x${h}`);
      assert.ok(room.w > 0 && room.h > 0, `${id} has room`);
      assert.ok(room.x >= box.x && room.y >= box.y && room.x + room.w <= box.x + box.w && room.y + room.h <= box.y + box.h, `${id} room is inside`);
      if (id !== 'full') assert.ok(shapeOutline(id, w, h)?.endsWith('Z'), `${id} outline closes`);
    }
  }
});

test('the editor photo gets nearly the whole shape, and the preview closes in on it', () => {
  for (const { id } of BG_SHAPES) {
    const [box, room] = [shapeBox(id, 1920, 1080), photoRoom(id, 1920, 1080)];
    assert.ok(room.w >= box.w * 0.9 && room.h >= box.h * 0.75, `${id} photo is big`);
    const { scale: k, x, y } = shapeCloseUp(id, 384, 216, { w: 384, h: 440 });
    const near = shapeExtent(id, 384 * k, 216 * k);
    assert.ok(Math.abs(near.x + near.w / 2 + x - 192 * k) < 0.01 && Math.abs(near.y + near.h / 2 + y - 108 * k) < 0.01, `${id} is in the middle`);
    assert.ok(near.w <= (id === 'full' ? 384 : 384.01) && near.h <= 440.01, `${id} still fits the pane`);
    if (id !== 'full') assert.ok(near.w > 380 || near.h > 436, `${id} fills it`);
  }
});

test('an unknown shape or a see-through background means full', () => {
  assert.equal(shapeOf(undefined), 'full');
  assert.equal(shapeOf('blob'), 'full');
  assert.equal(shapeOf('rectangle'), 'full', 'no longer offered; a project saved with it fills the canvas');
  assert.equal(shapeOf('heart', 'transparent'), 'full');
  assert.equal(shapeOf('heart', 'color'), 'heart');
});
