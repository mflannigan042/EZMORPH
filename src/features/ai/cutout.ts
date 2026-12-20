import { AlphaType, ColorType, ImageFormat, Skia } from '@shopify/react-native-skia';

import { chromaKey, looksCutOut } from './chromaKey';

/**
 * Takes the AI's picture of the subject on a flat green background and returns a PNG (base64) with
 * the background made transparent. Works the same on phones and the web (Skia decodes and encodes on both).
 * Returns null when the picture doesn't look like a cut-out, so the caller can say it didn't work.
 */
export function greenScreenToPng(base64: string): string | null {
  const data = Skia.Data.fromBase64(base64);
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) return null;
  const width = image.width();
  const height = image.height();
  const info = { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul };
  const pixels = image.readPixels(0, 0, info);
  if (!pixels || !(pixels instanceof Uint8Array)) return null;
  const keyed = chromaKey(pixels, width, height);
  if (!looksCutOut(keyed)) return null;
  const out = Skia.Image.MakeImage(info, Skia.Data.fromBytes(new Uint8Array(keyed.data.buffer)), width * 4);
  return out ? out.encodeToBase64(ImageFormat.PNG, 100) : null;
}
