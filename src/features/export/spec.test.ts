/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatBytes } from '../sizes/targetSize.ts';
import { aspectLabel, savedLabel, specLine } from './spec.ts';

test('aspectLabel names common ratios and falls back to a decimal', () => {
  assert.equal(aspectLabel(1080, 1350), '4:5');
  assert.equal(aspectLabel(1080, 1080), '1:1');
  assert.equal(aspectLabel(1920, 1080), '16:9');
  assert.equal(aspectLabel(1080, 1920), '9:16');
  assert.equal(aspectLabel(3024, 4032), '3:4');
  assert.equal(aspectLabel(1000, 333), '3.00:1');
});

test('specLine reads size, ratio, format and estimated bytes', () => {
  assert.equal(
    specLine({ width: 1080, height: 1350, format: 'jpg', quality: 92, bytes: 430080 }),
    `1080 × 1350 px · 4:5 · JPG 92% · ≈ ${formatBytes(430080)}`,
  );
});

test('specLine leaves out the size when it is not known yet', () => {
  assert.equal(specLine({ width: 1080, height: 1350, format: 'jpg', quality: 92, bytes: null }), '1080 × 1350 px · 4:5 · JPG 92%');
});

test('specLine shows PNG without a percent', () => {
  assert.equal(specLine({ width: 800, height: 800, format: 'png', quality: null, bytes: null }), '800 × 800 px · 1:1 · PNG');
});

test('specLine counts slides of a carousel', () => {
  assert.equal(
    specLine({ width: 1080, height: 1350, format: 'jpg', quality: 92, bytes: null, slides: 3 }),
    '3 slides · 1080 × 1350 px each · 4:5 · JPG 92%',
  );
});

test('savedLabel shows the change from the original file', () => {
  assert.equal(savedLabel(4_400_000, 640_000), '−85%');
  assert.equal(savedLabel(1000, 1000), '0%');
  assert.equal(savedLabel(1000, 1200), '+20% larger');
  assert.equal(savedLabel(0, 10), '');
});

test('the line tells the photo\'s own size and the saved size apart, and says one when they agree', () => {
  const base = { width: 1080, height: 1350, format: 'jpg' as const, quality: 92, bytes: null };
  assert.equal(specLine({ ...base, photo: '1600 × 1200 px' }), 'Photo 1600 × 1200 px · Saves as 1080 × 1350 px · 4:5 · JPG 92%');
  assert.equal(specLine({ ...base, photo: '1080 × 1350 px' }), specLine(base));
});
