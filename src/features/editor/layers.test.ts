/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hitTest, layersFromSaved, moveLayer, newText, startPosition, type TextLayer } from './layers.ts';

test('an old caption becomes one text layer in the same place', () => {
  const [layer] = layersFromSaved({
    caption: { text: 'Hello', fontId: 'bebas', size: 9, color: '#F0A54E', outline: true, shadow: false, position: 'top' },
    slides: 3,
  }) as TextLayer[];
  assert.equal(layer.kind, 'text');
  assert.equal(layer.text, 'Hello');
  assert.equal(layer.fontId, 'bebas');
  assert.equal(layer.size, 9);
  assert.equal(layer.outline, true);
  assert.equal(layer.shadow, false);
  assert.equal(layer.y, 0.12);
  assert.ok(Math.abs(layer.x - 1 / 6) < 1e-9, 'centered on the first of 3 slides');
});

test('an empty old caption gives no layers, and saved layers are kept as they are', () => {
  assert.deepEqual(layersFromSaved({ caption: { text: '  ' } }), []);
  assert.deepEqual(layersFromSaved({}), []);
  const layers = [newText(1, 0)];
  assert.equal(layersFromSaved({ layers, caption: { text: 'ignored' } }), layers);
});

test('new layers start on the first slide and do not stack exactly', () => {
  assert.equal(startPosition(4, 0).x, 0.125);
  assert.notEqual(startPosition(1, 0).y, startPosition(1, 1).y);
  assert.notEqual(newText(1, 0).id, newText(1, 0).id);
});

test('hit testing finds the topmost layer and respects rotation', () => {
  const boxes = [
    { cx: 50, cy: 50, w: 40, h: 40, rotation: 0 },
    { cx: 60, cy: 50, w: 40, h: 10, rotation: 0 },
  ];
  assert.equal(hitTest(boxes, 60, 50), 1, 'overlap goes to the top layer');
  assert.equal(hitTest(boxes, 40, 65), 0);
  assert.equal(hitTest(boxes, 5, 5), null);
  const tall = [{ cx: 50, cy: 50, w: 80, h: 10, rotation: 90 }];
  assert.equal(hitTest(tall, 50, 85), 0, 'a wide box turned 90° covers vertically');
  assert.equal(hitTest(tall, 85, 50), null);
});

test('a layer steps forward and backward, passing the photo', () => {
  const layers = [newText(1, 0), newText(1, 1)];
  const [a, b] = layers.map((l) => l.id);
  const order = (ls: typeof layers) => ls.map((l) => `${l.id === a ? 'a' : 'b'}${l.behind ? '-behind' : ''}`);
  const one = moveLayer(layers, b, 'backward') as typeof layers;
  assert.deepEqual(order(one), ['b', 'a']);
  const two = moveLayer(one, b, 'backward') as typeof layers;
  assert.deepEqual(order(two), ['b-behind', 'a']);
  assert.equal(moveLayer(two, b, 'backward'), two, 'already at the bottom');
  assert.deepEqual(order(moveLayer(two, b, 'forward') as typeof layers), ['b', 'a']);
  assert.equal(moveLayer(two, a, 'forward'), two, 'already at the top');
});
