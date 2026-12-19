/**
 * Rules for which photos EZMorph opens, kept free of React and Skia so they
 * can be tested directly. Decoding a very large photo is what runs a phone
 * out of memory, so the size is read from the file header, before decoding.
 */

export const MAX_MP = 100;
export const WARN_MP = 40;
const MEGAPIXEL = 1_000_000;

export type SizeCheck = { level: 'ok' } | { level: 'warn' | 'reject'; message: string };

/** Checks a photo's pixel size. A size that isn't known yet passes; decoding will still report a failure. */
export function checkSize(width: number, height: number): SizeCheck {
  if (!(width > 0) || !(height > 0)) return { level: 'ok' };
  const mp = (width * height) / MEGAPIXEL;
  const shown = Math.round(mp);
  if (mp > MAX_MP) {
    return { level: 'reject', message: `This photo is ${shown} megapixels. EZMorph opens photos up to ${MAX_MP} MP. Choose a smaller one.` };
  }
  if (mp > WARN_MP) {
    return { level: 'warn', message: `This is a large photo (${shown} MP), so editing may be slow. Photos under ${WARN_MP} MP are smoother.` };
  }
  return { level: 'ok' };
}

/** Keeps the first `max` photos and says how many were left out. */
export function capPhotos<T>(items: T[], max: number): { keep: T[]; dropped: number } {
  const keep = items.slice(0, Math.max(0, max));
  return { keep, dropped: items.length - keep.length };
}

export const UNSUPPORTED_MESSAGE = 'That file isn’t a photo EZMorph can open. Use JPG, PNG, WebP, GIF or HEIC.';

const SUPPORTED_MIME = /^image\/(jpeg|png|webp|gif|heic|heif)$/i;
const SUPPORTED_EXT = /\.(jpe?g|png|webp|gif|heic|heif)$/i;
const HEIC_MIME = /^image\/hei[cf]$/i;
const HEIC_EXT = /\.hei[cf]$/i;

/** Browsers often leave the type empty for HEIC, so the file name counts too. */
export const isSupportedPhoto = (name: string, mime: string) => SUPPORTED_MIME.test(mime) || SUPPORTED_EXT.test(name);
export const isHeic = (name: string, mime: string) => HEIC_MIME.test(mime) || HEIC_EXT.test(name);

export type PixelSize = { width: number; height: number };

const be16 = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const be32 = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const le16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const le24 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

/**
 * Width and height from the start of a JPEG, PNG, WebP or GIF file, or null
 * when the format or header isn't recognised (HEIC, or a JPEG whose header is
 * longer than the bytes given).
 */
export function readImageSize(b: Uint8Array): PixelSize | null {
  if (b.length >= 24 && be32(b, 0) === 0x89504e47 && ascii(b, 12, 4) === 'IHDR') {
    return { width: be32(b, 16), height: be32(b, 20) };
  }
  if (b.length >= 10 && ascii(b, 0, 4) === 'GIF8') return { width: le16(b, 6), height: le16(b, 8) };
  if (b.length >= 30 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') {
    const kind = ascii(b, 12, 4);
    if (kind === 'VP8X') return { width: le24(b, 24) + 1, height: le24(b, 27) + 1 };
    if (kind === 'VP8 ') return { width: le16(b, 26) & 0x3fff, height: le16(b, 28) & 0x3fff };
    if (kind === 'VP8L' && b[20] === 0x2f) {
      return {
        width: 1 + (b[21] | ((b[22] & 0x3f) << 8)),
        height: 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0x0f) << 10)),
      };
    }
    return null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = b[i + 1];
      if (marker === 0xff) {
        i += 1;
      } else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
        i += 2;
      } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: be16(b, i + 7), height: be16(b, i + 5) };
      } else {
        i += 2 + be16(b, i + 2);
      }
    }
  }
  return null;
}
