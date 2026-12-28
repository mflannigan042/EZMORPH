/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BG_SHAPES } from '../background/shape.ts';
import { GARLAND, GARLAND_WIDTH, artIn, placeGarland } from './artIds.ts';

test('an edit without our pictures loads none', () => {
  assert.deepEqual(artIn({ frame: 'brick', bgPhoto: 'data:image/jpeg;base64,AA' }), []);
  assert.deepEqual(artIn({ frame: 'none' }), []);
  assert.deepEqual(artIn({ frame: GARLAND.id, bgPhoto: 'art:slate' }), ['slate', 'garland']);
  assert.deepEqual(artIn({ frame: 'rustic-planks', bgPhoto: 'art:planks' }), ['planks', 'board-rustic']);
  assert.deepEqual(artIn({ frame: 'none', bgPhoto: 'art:blocks' }), ['blocks']);
  assert.deepEqual(artIn({ frame: 'cabin-wood' }), ['board-cabin']);
  assert.deepEqual(artIn({ frame: 'sun-chains' }), ['chains', 'sun']);
});

test('the flowers grow with Border width, keep their shape and match at every size', () => {
  for (const { id } of BG_SHAPES) {
    const [small, big] = [placeGarland(id, 1080, 1350, 5)!, placeGarland(id, 1080, 1350, 20)!];
    assert.ok(Math.abs(big.h / small.h - 4) < 1e-9 && Math.abs(big.w / small.w - 4) < 1e-9, id);
    const preview = placeGarland(id, 270, 337.5, 20)!;
    assert.ok(Math.abs(preview.x * 4 - big.x) < 1e-6 && Math.abs(preview.y * 4 - big.y) < 1e-6 && Math.abs(preview.h * 4 - big.h) < 1e-6, id);
    assert.equal(placeGarland(id, 1080, 1350, 0), null);
  }
  const start = placeGarland('full', 1080, 1350, GARLAND_WIDTH)!;
  assert.ok(start.h === 1350 && start.x === 0 && start.y === 0);
});
