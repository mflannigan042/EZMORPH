/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SIZE_PRESETS } from '../../constants/presets.ts';
import { CROPS, ORIGINAL_START, START_DOC, cropChoices, cropRatio, editStateFromDoc, originalSizePatch, restoreDoc, startDocFor } from './doc.ts';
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

test('A project saved before filter strength, clarity and grain opens with them off', () => {
  const d = restoreDoc({ look: 'noir', adj: { brightness: 10 } });
  assert.equal(d.lookStrength, 100);
  assert.equal(d.adj.clarity, 0);
  assert.equal(d.adj.grain, 0);
  assert.equal(d.adj.brightness, 10);
});

test('Stretch, a transparent background and a filter strength are kept as saved', () => {
  const d = restoreDoc({ fit: 'stretch', background: 'transparent', lookStrength: 40 });
  assert.equal(d.fit, 'stretch');
  assert.equal(d.background, 'transparent');
  assert.equal(d.lookStrength, 40);
});

test('Every crop id is unique and the old ones keep their ratios', () => {
  const ids = CROPS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const [id, ratio] of [['1:1', 1], ['4:5', 0.8], ['3:2', 1.5], ['16:9', 16 / 9], ['9:16', 9 / 16], ['21:9', 21 / 9], ['1.91:1', 1.91]] as const) {
    assert.equal(CROPS.find((c) => c.id === id)?.ratio, ratio, id);
  }
  assert.equal(CROPS.find((c) => c.id === 'output')?.label, 'Match size');
});

test('Match size follows the output shape, and crops nothing without one', () => {
  assert.equal(cropRatio('output', 1080 / 1350), 0.8);
  assert.equal(cropRatio('output'), null);
  assert.equal(cropRatio('output', null), null);
  assert.equal(cropRatio('1:1', 2), 1);
  assert.equal(cropRatio('unknown'), null);
});

test('Original size is offered no Match size crop; every other output is', () => {
  assert.ok(!cropChoices('original').some((c) => c.id === 'output'));
  assert.equal(cropChoices('original').length, CROPS.length - 1);
  assert.equal(cropChoices('ig-portrait'), CROPS);
});

test('Edit state carries clarity, grain and the output ratio for Match size', () => {
  const doc = { ...START_DOC, crop: 'output', adj: { ...NO_ADJUSTMENTS, clarity: 30, grain: 20 } };
  const s = editStateFromDoc(doc, [], 0.8);
  assert.equal(s.crop, 0.8);
  assert.equal(s.clarity, 30);
  assert.equal(s.grain, 20);
  assert.equal(editStateFromDoc(doc, []).crop, null);
});

test('a crop drawn by hand is used for any shape, and Original always means the whole photo', () => {
  const cropBox = { x: 0.1, y: 0.2, w: 0.5, h: 0.4 };
  assert.deepEqual(editStateFromDoc({ ...START_DOC, crop: 'free', cropBox }, []).crop, cropBox);
  assert.deepEqual(editStateFromDoc({ ...START_DOC, crop: '1:1', cropBox }, []).crop, cropBox);
  assert.equal(editStateFromDoc({ ...START_DOC, crop: 'original', cropBox }, []).crop, null);
  assert.equal(restoreDoc({ crop: '1:1' }).cropBox, null, 'a project saved before the crop box');
  assert.deepEqual(restoreDoc({ crop: 'free', cropBox }).cropBox, cropBox);
});
