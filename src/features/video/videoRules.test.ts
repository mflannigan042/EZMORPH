import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_VIDEO_BYTES,
  MAX_VIDEO_BYTES_PHONE,
  MIN_VIDEO_BPS,
  bitrateForLimit,
  capBitrate,
  checkVideoFile,
  describeVideo,
  evenSize,
  formatLimitBytes,
  formatClock,
  qualityBitrate,
  trimRange,
  trimTooShort,
  trimmedSeconds,
  videoFileName,
  videoOutputSize,
} from './videoRules.ts';

test('evenSize rounds down to even and keeps a floor', () => {
  assert.equal(evenSize(1080), 1080);
  assert.equal(evenSize(851), 850);
  assert.equal(evenSize(315), 314);
  assert.equal(evenSize(10), 64);
});

test('destination sizes are used as given, made even, and flagged when changed', () => {
  assert.deepEqual(videoOutputSize({ kind: 'destination', width: 1080, height: 1920 }, 1280, 720), { width: 1080, height: 1920, adjusted: false });
  assert.deepEqual(videoOutputSize({ kind: 'destination', width: 851, height: 315 }, 1280, 720), { width: 850, height: 314, adjusted: true });
  const big = videoOutputSize({ kind: 'destination', width: 7680, height: 4320 }, 1280, 720);
  assert.equal(big.width, 3840);
  assert.equal(big.height, 3840);
});

test('keep shape scales to the longest side and stays even', () => {
  assert.deepEqual(videoOutputSize({ kind: 'scale', longest: 1280 }, 1920, 1080), { width: 1280, height: 720, adjusted: false });
  assert.deepEqual(videoOutputSize({ kind: 'scale', longest: 1280 }, 1080, 1920), { width: 720, height: 1280, adjusted: false });
  assert.deepEqual(videoOutputSize({ kind: 'scale', longest: null }, 1920, 1080), { width: 1920, height: 1080, adjusted: false });
  // 1281 × 721 source scaled to 640 gives odd numbers before rounding.
  const o = videoOutputSize({ kind: 'scale', longest: 640 }, 1281, 721);
  assert.equal(o.width % 2, 0);
  assert.equal(o.height % 2, 0);
  assert.equal(videoOutputSize({ kind: 'scale', longest: null }, 7680, 4320).width, 3840);
});

test('bitrateForLimit fits the limit and refuses an impossible one', () => {
  const r = bitrateForLimit(10, 60, true);
  assert.ok(r.ok);
  // 10 MB over 60 s is about 1.4 Mbit/s in all; the video part is less.
  assert.ok(r.bps > 1_000_000 && r.bps < 1_400_000);
  const total = (r.bps + 96_000) * 60;
  assert.ok(total / 8 < 10 * 1024 * 1024);
  assert.equal(bitrateForLimit(10, 3600, true).ok, false);
  assert.equal(bitrateForLimit(10, 0, true).ok, false);
  assert.ok(bitrateForLimit(10, 60, false).bps > r.bps);
  assert.ok(MIN_VIDEO_BPS > 0);
});

test('trimRange returns null when nothing is cut', () => {
  assert.equal(trimRange(0, null, 30), null);
  assert.equal(trimRange(0, 30, 30), null);
  assert.deepEqual(trimRange(5, null, 30), { start: 5, end: 30 });
  assert.deepEqual(trimRange(5, 12, 30), { start: 5, end: 12 });
  assert.deepEqual(trimRange(-3, 99, 30), null);
});

test('trimmedSeconds and trimTooShort', () => {
  assert.equal(trimmedSeconds(0, null, 30), 30);
  assert.equal(trimmedSeconds(5, 12, 30), 7);
  assert.equal(trimTooShort(5, 5.05, 30), true);
  assert.equal(trimTooShort(5, 12, 30), false);
});

test('formatClock', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(65), '1:05');
  assert.equal(formatClock(7.5), '0:07.5');
  assert.equal(formatClock(59.97), '1:00');
});

test('videoFileName cleans the name', () => {
  assert.equal(videoFileName('My Trip.MOV', 1080, 1920, 'mp4'), 'My-Trip-1080x1920.mp4');
  assert.equal(videoFileName('a/b:c?.mp4', 640, 360, 'webm'), 'abc-640x360.webm');
  assert.equal(videoFileName('???.mp4', 640, 360, 'webm'), 'video-640x360.webm');
});

test('checkVideoFile', () => {
  assert.equal(checkVideoFile({ name: 'a.mp4', size: 1000, type: 'video/mp4' }), null);
  assert.equal(checkVideoFile({ name: 'a.mov', size: 1000, type: '' }), null);
  assert.match(checkVideoFile({ name: 'a.png', size: 10, type: 'image/png' }) ?? '', /video/);
  assert.match(checkVideoFile({ name: 'a.mp4', size: 0, type: 'video/mp4' }) ?? '', /empty/);
  assert.match(checkVideoFile({ name: 'a.mp4', size: MAX_VIDEO_BYTES + 1, type: 'video/mp4' }) ?? '', /500 MB/);
  assert.equal(checkVideoFile({ name: 'a.mp4', size: MAX_VIDEO_BYTES + 1, type: 'video/mp4' }, MAX_VIDEO_BYTES_PHONE), null);
  assert.match(checkVideoFile({ name: 'a.mp4', size: MAX_VIDEO_BYTES_PHONE + 1, type: 'video/mp4' }, MAX_VIDEO_BYTES_PHONE) ?? '', /1 GB/);
});

test('describeVideo mentions an overshoot of the limit', () => {
  const base = { bytesIn: 50 * 1024 * 1024, bytesOut: 8 * 1024 * 1024, width: 1280, height: 720, seconds: 30, limitMB: 10 };
  assert.equal(describeVideo(base), 'Done: 1280 × 720, 0:30, 8.0 MB (was 50.0 MB).');
  assert.match(describeVideo({ ...base, bytesOut: 11 * 1024 * 1024 }), /a little over 10 MB/);
  assert.doesNotMatch(describeVideo({ ...base, limitMB: null, bytesOut: 11 * 1024 * 1024 }), /over/);
});

test('capBitrate keeps a loose limit from inflating the file', () => {
  assert.equal(capBitrate(50_000_000, 1920, 1080), Math.round(1920 * 1080 * 6));
  assert.equal(capBitrate(1_000_000, 1920, 1080), 1_000_000);
});

test('formatLimitBytes', () => {
  assert.equal(formatLimitBytes(500 * 1024 * 1024), '500 MB');
  assert.equal(formatLimitBytes(1024 * 1024 * 1024), '1 GB');
});

test('qualityBitrate rises with quality and size and stays in range', () => {
  const low = qualityBitrate('low', 1920, 1080);
  const mid = qualityBitrate('medium', 1920, 1080);
  const high = qualityBitrate('high', 1920, 1080);
  assert.ok(low < mid && mid < high);
  assert.equal(mid, Math.round(1920 * 1080 * 3));
  assert.ok(qualityBitrate('medium', 640, 360) < mid);
  assert.ok(qualityBitrate('high', 3840, 2160) <= 40_000_000);
  assert.ok(qualityBitrate('low', 64, 64) >= 150_000);
});
