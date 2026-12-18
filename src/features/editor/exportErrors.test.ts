/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { describeExportError, ExportCanceled, ExportError } from './exportErrors.ts';
import { keepsTransparency, needsWhiteFill } from './exportFormat.ts';

const ctx = { width: 4096, height: 2160, format: 'WebP' };

test('a draw failure names the size and suggests a smaller one', () => {
  const msg = describeExportError(new ExportError('draw', new Error('Rendering failed')), ctx);
  assert.match(msg, /couldn’t draw the picture at 4,096 × 2,160 px/);
  assert.match(msg, /smaller size/);
});

test('an encode failure names the format and offers another one', () => {
  assert.match(describeExportError(new ExportError('encode', new Error('empty')), ctx), /couldn’t make a WebP file.*Try JPG/);
  assert.match(describeExportError(new ExportError('encode', new Error('empty')), { ...ctx, format: 'JPG' }), /Try PNG/);
});

test('running out of memory is called out, whichever step it hit', () => {
  for (const stage of ['draw', 'encode'] as const) {
    const msg = describeExportError(new ExportError(stage, new RangeError('Array buffer allocation failed')), ctx);
    assert.match(msg, /isn’t enough memory/, stage);
  }
});

test('save failures say whether it was permission, storage or something else', () => {
  assert.match(describeExportError(new ExportError('save', new Error('Permission denied')), ctx), /Turn on photo access/);
  assert.match(describeExportError(new ExportError('save', new Error('ENOSPC: no space left')), ctx), /out of storage/);
  assert.match(describeExportError(new ExportError('save', new Error('boom')), ctx), /saving or sharing it failed/);
});

test('an error from nowhere in particular still gets a plain message', () => {
  assert.match(describeExportError(new Error('???'), ctx), /Export didn’t work/);
  assert.match(describeExportError(undefined, ctx), /Export didn’t work/);
});

test('cancelling is its own kind of error', () => {
  const e = new ExportCanceled();
  assert.ok(e instanceof Error);
  assert.equal(e.name, 'ExportCanceled');
});

test('only PNG and WebP keep a transparent background; JPG gets a white fill', () => {
  assert.deepEqual([keepsTransparency('png'), keepsTransparency('webp'), keepsTransparency('jpg')], [true, true, false]);
  assert.equal(needsWhiteFill('transparent', 'jpg'), true);
  assert.equal(needsWhiteFill('transparent', 'png'), false);
  assert.equal(needsWhiteFill('transparent', 'webp'), false);
  assert.equal(needsWhiteFill('blur', 'jpg'), false);
  assert.equal(needsWhiteFill('color', 'jpg'), false);
});
