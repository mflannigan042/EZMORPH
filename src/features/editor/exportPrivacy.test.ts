/// <reference types="node" />
// FR-8: an exported file has the photo upright and carries no location (EXIF/GPS) data.
// Runs the same CanvasKit build that react-native-skia ships for the web.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SAMPLE = readFileSync('assets/images/sample.jpg');
const GPS_TAG = Buffer.from([0x25, 0x88]); // 0x8825 little endian: the GPS block pointer in IFD0

// Minimal CanvasKit surface used here; the package types are not needed for a test.
type Img = {
  width(): number;
  height(): number;
  encodeToBytes(f: unknown, q?: number): Uint8Array | null;
  readPixels(x: number, y: number, info: object): Float32Array | Uint8Array | null;
};
type Surface = { getCanvas(): { drawImage(i: Img, x: number, y: number): void }; makeImageSnapshot(): Img };
type CK = {
  ImageFormat: Record<'JPEG' | 'WEBP' | 'PNG', unknown>;
  ColorType: { RGBA_8888: unknown };
  AlphaType: { Unpremul: unknown };
  ColorSpace: { SRGB: unknown };
  MakeImageFromEncoded(b: Uint8Array): Img | null;
  MakeSurface(w: number, h: number): Surface | null;
};
let ck: CK;

before(async () => {
  const init = require('canvaskit-wasm/bin/full/canvaskit.js');
  ck = await init({ locateFile: () => 'node_modules/canvaskit-wasm/bin/full/canvaskit.wasm' });
});

/** The sample JPEG with an EXIF block holding an orientation tag and a GPS latitude reference. */
function withExif(orientation: number): Buffer {
  const t = Buffer.alloc(56);
  t.write('II', 0, 'latin1');
  t.writeUInt16LE(42, 2);
  t.writeUInt32LE(8, 4);
  t.writeUInt16LE(2, 8); // IFD0 has two entries
  t.writeUInt16LE(0x0112, 10); t.writeUInt16LE(3, 12); t.writeUInt32LE(1, 14); t.writeUInt16LE(orientation, 18);
  t.writeUInt16LE(0x8825, 22); t.writeUInt16LE(4, 24); t.writeUInt32LE(1, 26); t.writeUInt32LE(38, 30);
  t.writeUInt16LE(1, 38); // GPS IFD with one entry: GPSLatitudeRef = "N"
  t.writeUInt16LE(1, 40); t.writeUInt16LE(2, 42); t.writeUInt32LE(2, 44); t.write('N\0', 48, 'latin1');
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t]);
  const header = Buffer.alloc(4);
  header.writeUInt16BE(0xffe1, 0);
  header.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([SAMPLE.subarray(0, 2), header, body, SAMPLE.subarray(2)]);
}

/** Draw the way the editor's export does (decode, paint on a surface, encode a snapshot). */
function exportAs(source: Buffer, format: 'JPEG' | 'WEBP' | 'PNG'): Uint8Array {
  const img = ck.MakeImageFromEncoded(source);
  assert.ok(img, 'decodes');
  const surface = ck.MakeSurface(img.width(), img.height());
  assert.ok(surface, 'surface');
  surface.getCanvas().drawImage(img, 0, 0);
  const out = surface.makeImageSnapshot().encodeToBytes(ck.ImageFormat[format], 90);
  assert.ok(out, 'encodes');
  return out;
}

/** Marker segments of a JPEG, up to the start of the scan. */
function jpegMarkers(b: Uint8Array): number[] {
  const markers: number[] = [];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const m = b[i + 1];
    markers.push(m);
    if (m === 0xda) break;
    i += 2 + ((b[i + 2] << 8) | b[i + 3]);
  }
  return markers;
}

test('the test file really carries EXIF and GPS data', () => {
  const src = withExif(1);
  assert.ok(src.includes('Exif'));
  assert.ok(src.includes(GPS_TAG));
  assert.ok(jpegMarkers(src).includes(0xe1));
});

test('EXIF orientation is applied: 6 and 8 turn the photo upright, 1 and 3 keep its size', () => {
  const plain = ck.MakeImageFromEncoded(SAMPLE);
  assert.ok(plain);
  const w = plain.width();
  const h = plain.height();
  for (const [o, swapped] of [[1, false], [3, false], [6, true], [8, true]] as const) {
    const img = ck.MakeImageFromEncoded(withExif(o));
    assert.ok(img, `orientation ${o} decodes`);
    assert.deepEqual([img.width(), img.height()], swapped ? [h, w] : [w, h], `orientation ${o}`);
  }
});

test('orientation 6 turns the photo clockwise and 8 counterclockwise', () => {
  const px = (img: Img, x: number, y: number) =>
    Array.from(
      img.readPixels(x, y, {
        width: 1,
        height: 1,
        colorType: ck.ColorType.RGBA_8888,
        alphaType: ck.AlphaType.Unpremul,
        colorSpace: ck.ColorSpace.SRGB,
      }) ?? [],
    );
  const plain = ck.MakeImageFromEncoded(SAMPLE)!;
  const w = plain.width();
  const h = plain.height();
  const six = ck.MakeImageFromEncoded(withExif(6))!;
  const eight = ck.MakeImageFromEncoded(withExif(8))!;
  // Clockwise: the stored bottom-left corner ends up top-left. Counterclockwise: the stored top-right does.
  assert.deepEqual(px(six, 0, 0), px(plain, 0, h - 1));
  assert.deepEqual(px(eight, 0, 0), px(plain, w - 1, 0));
  assert.notDeepEqual(px(plain, 0, h - 1), px(plain, w - 1, 0), 'the two corners differ, so the check can fail');
});

for (const [format, ext] of [['JPEG', 'jpg'], ['WEBP', 'webp'], ['PNG', 'png']] as const) {
  test(`a ${ext} export has no EXIF, GPS or other metadata`, () => {
    const out = exportAs(withExif(6), format);
    const buf = Buffer.from(out);
    assert.ok(!buf.includes('Exif'), 'no Exif header');
    if (format === 'JPEG') {
      // Only the image data segments: no APP1 (EXIF/XMP), no APP13 (IPTC), no comment.
      const metadata = jpegMarkers(out).filter((m) => m === 0xe1 || m === 0xed || m === 0xfe);
      assert.deepEqual(metadata, []);
    } else if (format === 'WEBP') {
      assert.ok(!buf.includes('EXIF') && !buf.includes('XMP '), 'no EXIF or XMP chunk');
    } else {
      assert.ok(!buf.includes('eXIf') && !buf.includes('iTXt') && !buf.includes('tEXt'), 'no metadata chunk');
    }
  });
}
