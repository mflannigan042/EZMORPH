/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SIZE_PRESETS } from '../../constants/presets.ts';
import { CROPS, ORIGINAL_START, START_DOC, editStateFromDoc, originalSizePatch, restoreDoc, startDocFor } from './doc.ts';
import { NO_ADJUSTMENTS } from './looks.ts';

test('Nothing saved gives the starting doc', () => {
  assert.deepEqual(restoreDoc(undefined), START_DOC);
  assert.deepEqual(restoreDoc(null), START_DOC);
  assert.deepEqual(restoreDoc('nope'), START_DOC);
});

test('Saved settings win and every other value keeps its default', () => {
  const d = restoreDoc({ presetId: 'story' });
  assert.equal(d.presetId, 'story');
  assert.deepEqual({ ...d, presetId: START_DOC.presetId }, START_DOC);
});

test('Every preset id, "original" and "custom" are kept as saved', () => {
  for (const id of [...SIZE_PRESETS.map((p) => p.id), 'original', 'custom']) {
    assert.equal(restoreDoc({ presetId: id }).presetId, id);
  }
});

test('Adjustments from an older save are filled in', () => {
  const d = restoreDoc({ adj: { brightness: 20 } });
  assert.deepEqual(d.adj, { ...NO_ADJUSTMENTS, brightness: 20 });
});

test('An old single caption becomes a text layer', () => {
  const d = restoreDoc({ caption: { text: 'Hello', position: 'top' } });
  assert.equal(d.layers.length, 1);
  assert.equal(d.layers[0].kind, 'text');
});

test('Crops include 4:3 and Original has no ratio', () => {
  assert.deepEqual(CROPS.find((c) => c.id === '4:3'), { id: '4:3', label: '4:3', ratio: 4 / 3 });
  assert.equal(CROPS.find((c) => c.id === 'original')?.ratio, null);
});

test('Compress, Upscale and Resize > Crop start at Original size', () => {
  assert.equal(startDocFor('compress').presetId, 'original');
  assert.equal(startDocFor('upscale').presetId, 'original');
  const crop = startDocFor('resize', 'crop');
  assert.equal(crop.presetId, 'original');
  assert.equal(crop.crop, 'original');
});

test('Resize and no tool start from the default doc, as a new object', () => {
  assert.equal(startDocFor('resize').presetId, START_DOC.presetId);
  assert.deepEqual(startDocFor('resize'), START_DOC);
  assert.deepEqual(startDocFor(undefined), START_DOC);
  assert.notEqual(startDocFor(undefined), START_DOC);
  assert.notEqual(startDocFor('compress'), startDocFor('compress'));
});

test('Edit state follows the doc, with the crop ratio looked up and the matrix passed through', () => {
  const matrix = [1, 0, 0, 0, 0];
  const s = editStateFromDoc({ ...START_DOC, crop: '16:9', zoom: 1.5, slides: 3 }, matrix);
  assert.equal(s.crop, 16 / 9);
  assert.equal(s.zoom, 1.5);
  assert.equal(s.slides, 3);
  assert.equal(s.matrix, matrix);
  assert.equal(s.vignette, NO_ADJUSTMENTS.vignette);
  assert.equal(editStateFromDoc(START_DOC, matrix).crop, null);
});

test('Original size draws the photo edge to edge: no border padding or shadow', () => {
  for (const d of [startDocFor('compress'), startDocFor('upscale'), startDocFor('resize', 'crop'), ORIGINAL_START]) {
    assert.equal(d.presetId, 'original');
    assert.equal(d.padding, 0);
    assert.equal(d.shadow, false);
  }
  assert.equal(startDocFor('resize').padding, START_DOC.padding);
});

test('Choosing Original size drops the default border but keeps one the user picked', () => {
  assert.deepEqual(originalSizePatch(START_DOC), { presetId: 'original', padding: 0, shadow: false });
  assert.deepEqual(originalSizePatch({ ...START_DOC, frame: 'solid', padding: 8 }), { presetId: 'original' });
});
