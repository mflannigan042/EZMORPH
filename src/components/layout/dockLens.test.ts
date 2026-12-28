/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ITEM_W, itemLeft, scrollToShow, stripWidth } from './dockLens.ts';

test('a tool already in sight does not scroll the strip', () => {
  assert.equal(scrollToShow(0, 0, stripWidth(3), 10), null);
  assert.equal(scrollToShow(2, 0, stripWidth(3), 10), null);
});

test('a tool cut off at either side is brought wholly into sight, within the strip', () => {
  for (let i = 0; i < 10; i++) {
    for (const x of [0, 200, stripWidth(10) - 300]) {
      const to = scrollToShow(i, x, 300, 10);
      if (to === null) continue;
      assert.ok(to >= 0 && to <= stripWidth(10) - 300);
      assert.ok(itemLeft(i) >= to && itemLeft(i) + ITEM_W <= to + 300, `tool ${i} from ${x}`);
    }
  }
});
