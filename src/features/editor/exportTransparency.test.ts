/// <reference types="node" />
// Why a JPG export of a transparent background is filled with white first: what each format keeps.
// Runs the same CanvasKit build that react-native-skia ships for the web.
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

type Img = { readPixels(x: number, y: number, info: object): Float32Array | Uint8Array | null };
type Surface = {
  getCanvas(): { clear(c: Float32Array): void; drawRect(r: Float32Array, p: unknown): void };
  makeImageSnapshot(): Img;
};
type CK = {
  ImageFormat: Record<'JPEG' | 'WEBP' | 'PNG', unknown>;
  ColorType: { RGBA_8888: unknown };
  AlphaType: { Unpremul: unknown };
  ColorSpace: { SRGB: unknown };
  MakeImageFromEncoded(b: Uint8Array): (Img & { encodeToBytes(f: unknown, q?: number): Uint8Array | null }) | null;
  MakeSurface(w: number, h: number): Surface | null;
  Color(r: number, g: number, b: number, a: number): Float32Array;
  TRANSPARENT: Float32Array;
};
let ck: CK;

before(async () => {
  const init = require('canvaskit-wasm/bin/full/canvaskit.js');
  ck = await init({ locateFile: () => 'node_modules/canvaskit-wasm/bin/full/canvaskit.wasm' });
});

/** A surface that is clear (or white) everywhere, encoded, decoded again and read at one pixel. */
function roundTrip(format: 'JPEG' | 'WEBP' | 'PNG', fill: 'clear' | 'white'): number[] {
  const surface = ck.MakeSurface(32, 32)!;
  surface.getCanvas().clear(fill === 'white' ? ck.Color(255, 255, 255, 1) : ck.TRANSPARENT);
  const snap = surface.makeImageSnapshot() as Img & { encodeToBytes(f: unknown, q?: number): Uint8Array | null };
  const bytes = snap.encodeToBytes(ck.ImageFormat[format], 90)!;
  const back = ck.MakeImageFromEncoded(bytes)!;
  return Array.from(
    back.readPixels(16, 16, {
      width: 1,
      height: 1,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Unpremul,
      colorSpace: ck.ColorSpace.SRGB,
    }) ?? [],
  );
}

test('PNG and WebP keep clear pixels clear', () => {
  assert.equal(roundTrip('PNG', 'clear')[3], 0);
  assert.equal(roundTrip('WEBP', 'clear')[3], 0);
});

test('JPG can not hold transparency: clear pixels come back opaque, so a white fill is needed', () => {
  const clear = roundTrip('JPEG', 'clear');
  assert.equal(clear[3], 255, 'a JPG is always opaque');
  assert.ok(clear[0] < 40, `clear pixels turn dark in a JPG, got ${clear.slice(0, 3)}`);
  const white = roundTrip('JPEG', 'white');
  assert.ok(white[0] > 245 && white[1] > 245 && white[2] > 245, `a white fill stays white, got ${white.slice(0, 3)}`);
});
