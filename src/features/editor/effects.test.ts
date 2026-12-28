/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EFFECT_IDS, effectFor, effectSource, effectUniforms, isWater } from './effects.ts';
import { LOOKS, NO_ADJUSTMENTS, buildMatrix } from './looks.ts';
import { GLASS_ID } from './stainedGlass.ts';
import { WATER_IDS } from './underwater.ts';

const BOX = { x: 10, y: 20, w: 400, h: 300 };

test('every filter offered has a shader drawing, and nothing is drawn that is not offered', () => {
  assert.deepEqual(LOOKS.slice(1).map((l) => l.id).sort(), [...EFFECT_IDS, GLASS_ID, ...WATER_IDS].sort());
  for (const id of ['original', 'ember', 'toString', 'nope']) assert.equal(effectFor(id), null);
});

test('no strength draws nothing, and the adjustments go in as a matrix', () => {
  assert.equal(effectFor('bright-pop', 0), null);
  assert.equal(effectFor('bright-pop', 50)?.strength, 0.5);
  const warm = { ...NO_ADJUSTMENTS, warmth: 30 };
  assert.deepEqual(effectFor('tape-88', 100, warm)?.matrix, buildMatrix('original', warm));
});

test('each filter gives its shader every input, in the order the shader declares them', () => {
  for (const { id } of LOOKS.slice(1)) {
    const e = effectFor(id)!;
    const declared = [...effectSource(e).matchAll(/^uniform (float\d?) (\w+);/gm)];
    const inputs = effectUniforms(e, BOX);
    assert.deepEqual(Object.keys(inputs), declared.map((d) => d[2]), id);
    Object.values(inputs).forEach((v, i) => assert.equal([v].flat().length, Number(declared[i][1].slice(5) || 1), `${id} ${declared[i][2]}`));
    assert.ok(Object.values(inputs).flat().every(Number.isFinite), id);
  }
});

test('Underwater keeps its own shader, and no two filters share the same settings', () => {
  assert.ok(isWater(effectFor('reef-light')!));
  assert.ok(!isWater(effectFor('drama')!));
  const settings = EFFECT_IDS.map((id) => JSON.stringify(effectUniforms(effectFor(id)!, BOX)));
  assert.equal(new Set(settings).size, EFFECT_IDS.length);
});

test('a filter carries only the parts of the shader it uses', () => {
  const source = (id: string) => effectSource(effectFor(id)!);
  assert.ok(source('pencil-sketch').includes('pencil > 0.0') && !source('pencil-sketch').includes('dots > 0.0'));
  assert.ok(source('bright-pop').length < source('drama').length);
  for (const { id } of LOOKS.slice(1)) {
    const count = (c: string) => source(id).split(c).length;
    assert.equal(count('{'), count('}'), `${id} braces`);
  }
});
