import {
  ImageFormat,
  type SkImage,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import { EXPORT_FORMATS, type ExportFormat } from '@/features/editor/exportFormat';
import { EditorScene, SlideScene, type EditState } from '@/features/editor/EditorCanvas';
import { loadArtFor } from '@/features/art/art';
import { drawImage } from '@/lib/drawImage';

type RenderArgs = {
  image: SkImage;
  width: number;
  height: number;
  state: EditState;
  fonts: SkTypefaceFontProvider | null;
};

/** Encodes a rendered image as base64 in the given format and quality, for `encodeImage`. */
export const skiaEncoder = (img: SkImage) => (format: ExportFormat, quality: number) =>
  img.encodeToBase64(ImageFormat[EXPORT_FORMATS[format].skia], quality);

/** The whole edit drawn at exactly `width` x `height`. */
export async function renderEdit({ image, width, height, state, fonts }: RenderArgs): Promise<SkImage> {
  await loadArtFor(state);
  const img = await drawImage(<EditorScene image={image} width={width} height={height} state={state} fonts={fonts} />, {
    width,
    height,
  });
  if (!img) throw new Error('Rendering failed');
  return img;
}

/** One carousel slide at `width` x `height`, cut from a strip `fullWidth` wide. */
export async function renderSlide({
  image,
  width,
  height,
  state,
  fonts,
  index,
  fullWidth,
}: RenderArgs & { index: number; fullWidth: number }): Promise<SkImage> {
  await loadArtFor(state);
  const img = await drawImage(
    <SlideScene index={index} image={image} width={fullWidth} height={height} state={state} fonts={fonts} />,
    { width, height },
  );
  if (!img) throw new Error('Rendering failed');
  return img;
}
