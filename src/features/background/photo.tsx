import { Image, ImageFormat, Skia, type SkImage } from '@shopify/react-native-skia';

import { artImage } from '@/features/art/art';
import { artBackground } from '@/features/art/artIds';
import { checkSize } from '@/features/import/limits';
import { pickPhotos } from '@/features/import/pickPhotos';
import { drawImage } from '@/lib/drawImage';

/** Longest side kept for a background photo. It is stored inside the edit, so it stays small. */
const MAX_PX = 1600;

const cache = new Map<string, SkImage | null>();

/** The decoded background photo for a stored `data:` URI, or one of our own (null until it has loaded). Synchronous, so exports can draw it too. */
export function backgroundImage(uri: string): SkImage | null {
  const ours = artBackground(uri);
  if (ours) return artImage(ours);
  let image = cache.get(uri);
  if (image === undefined) {
    image = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(uri.slice(uri.indexOf(',') + 1)));
    cache.set(uri, image);
    // Old ones are dropped, not disposed: a drawing may still hold them.
    if (cache.size > 4) cache.delete(cache.keys().next().value!);
  }
  return image;
}

/** Asks for a photo and shrinks it for use as a background. Null when cancelled; throws a readable message. */
export async function pickBackground(): Promise<string | null> {
  // Called straight from the tap, as the web file dialog requires.
  const [picked] = await pickPhotos(1);
  if (!picked) return null;
  if (picked.skipped) throw new Error(picked.skipped);
  try {
    const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(picked.uri));
    if (!image) throw new Error('That photo couldn’t be opened.');
    const size = checkSize(image.width(), image.height());
    if (size.level === 'reject') throw new Error(size.message);
    const k = Math.min(1, MAX_PX / Math.max(image.width(), image.height()));
    const width = Math.max(1, Math.round(image.width() * k));
    const height = Math.max(1, Math.round(image.height() * k));
    const small = await drawImage(<Image image={image} x={0} y={0} width={width} height={height} fit="fill" />, { width, height });
    if (!small) throw new Error('That photo couldn’t be opened.');
    return `data:image/jpeg;base64,${small.encodeToBase64(ImageFormat.JPEG, 82)}`;
  } finally {
    if (picked.uri.startsWith('blob:')) URL.revokeObjectURL(picked.uri);
  }
}
