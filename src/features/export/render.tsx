import {
  ImageFormat,
  type SkImage,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import { EXPORT_FORMATS, type ExportFormat } from '@/features/editor/exportFormat';
import { EditorScene, SlideScene, filterJob, type EditState } from '@/features/editor/EditorCanvas';
import { flattenForFormat } from '@/features/export/encodeImage';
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

/** Longest side of a project's preview thumbnail, in pixels. */
const THUMB_PX = 360;

/**
 * A small JPG of the whole edit (all slides), as a data URI, for the Projects list. A filter is drawn the way the screen
 * draws it: the other way, the graphics chip would first prepare it again, which can hold everything up for a second.
 */
export async function renderThumb({ image, width, height, state, fonts }: RenderArgs): Promise<string> {
  await loadArtFor(state);
  const s = THUMB_PX / Math.max(width, height);
  // A JPG has no transparency, so a transparent background is shown on white.
  const scene = { image, width: Math.max(1, Math.round(width * s)), height: Math.max(1, Math.round(height * s)), state: flattenForFormat(state, 'jpg') };
  const job = filterJob(scene, 1);
  const filtered = job ? await drawImage(job.draw(1), { width: job.width, height: job.height }) : undefined;
  const thumb = await drawImage(<EditorScene {...scene} fonts={fonts} filtered={filtered ?? undefined} />, { width: scene.width, height: scene.height });
  filtered?.dispose();
  if (!thumb) throw new Error('Rendering failed');
  const uri = `data:image/jpeg;base64,${thumb.encodeToBase64(ImageFormat.JPEG, 70)}`;
  thumb.dispose();
  return uri;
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
