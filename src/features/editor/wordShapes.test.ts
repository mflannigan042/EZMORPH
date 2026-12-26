/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { layoutWord, splitLetters, WORD_SHAPES, type WordShape } from './wordShapes.ts';

const word = [...'MORPHING'];
const widths = word.map(() => 10);
const lay = (shape: Exclude<WordShape, 'straight'>) => layoutWord(shape, word, widths, 20);

test('emoji, accents and flags stay whole, and lines are joined by a space', () => {
  assert.deepEqual(splitLetters(' a\nb '), ['a', ' ', 'b']);
  assert.deepEqual(splitLetters('é👍🏽👨‍👩‍👧🇺🇸'), ['é', '👍🏽', '👨‍👩‍👧', '🇺🇸']);
});

test('every shape places every letter inside its box', () => {
  for (const { id } of WORD_SHAPES) {
    if (id === 'straight') continue;
    const { glyphs, w, h } = lay(id);
    assert.equal(glyphs.length, word.length, id);
    assert.ok(w > 0 && h > 0, id);
    for (const g of glyphs) assert.ok(Math.abs(g.x) <= w / 2 && Math.abs(g.y) <= h / 2, id);
  }
});

test('circle letters are all the same distance from one middle', () => {
  // Each letter is tilted to face outward, so stepping back along that tilt by the radius finds the middle.
  const radius = 18;
  const middles = lay('circle').glyphs.map((g) => {
    const a = ((g.rotation - 90) * Math.PI) / 180;
    return [g.x - radius * Math.cos(a), g.y - radius * Math.sin(a)];
  });
  for (const [x, y] of middles) assert.ok(Math.hypot(x - middles[0][0], y - middles[0][1]) < 1e-9);
});

test('arch rises in the middle and smile dips', () => {
  const arch = lay('arch').glyphs;
  assert.ok(arch[3].y < arch[0].y);
  assert.ok(arch[0].rotation < 0 && arch[7].rotation > 0);
  const smile = lay('valley').glyphs;
  assert.ok(smile[3].y > smile[0].y);
});

test('zigzag climbs then falls, tilted each way', () => {
  const g = lay('zigzag').glyphs;
  assert.ok(g[1].y < g[0].y && g[4].y > g[3].y);
  assert.equal(Math.round(g[0].rotation), -35);
  assert.equal(Math.round(g[3].rotation), 35);
});

test('vertical stacks letters; stairs step down; slant rises', () => {
  const v = lay('vertical');
  assert.ok(v.glyphs.every((g, i) => g.x === 0 && (i === 0 || g.y > v.glyphs[i - 1].y)));
  assert.ok(v.h > v.w);
  const s = lay('stairs').glyphs;
  assert.ok(s[7].y > s[0].y && s[7].x > s[0].x);
  const up = lay('slant').glyphs;
  assert.ok(up[7].y < up[0].y);
});

test('no letters means no box', () => {
  assert.deepEqual(layoutWord('circle', [], [], 20), { glyphs: [], w: 0, h: 0 });
});
