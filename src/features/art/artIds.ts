/** Which of the app's own pictures an edit uses, and where the flowers go. Pure, so it can be tested. */
import { shapeBox, type BgShapeId } from '../background/shape.ts';

import { ART_FRAMES, artOf, type FrameArtId } from './artFrames.ts';

export type ArtId = 'slate' | 'planks' | 'tread' | 'blocks' | 'garland' | FrameArtId;

/** The backgrounds of ours. `id` is what `bgPhoto` holds, in place of an imported photo's data. */
export const ART_BACKGROUNDS: readonly { id: string; art: ArtId; name: string }[] = [
  { id: 'art:slate', art: 'slate', name: 'Dark slate' },
  { id: 'art:planks', art: 'planks', name: 'Rustic planks' },
  { id: 'art:tread', art: 'tread', name: 'Rusty tread plate' },
  { id: 'art:blocks', art: 'blocks', name: 'Metal blocks' },
];

/** The border that is a picture lying on the photo. It takes no room from the photo; Border width is its size. */
export const GARLAND = { id: 'garland', name: 'Flower garland' } as const;

/** The size the flowers start at: about as tall as the picture. */
export const GARLAND_WIDTH = 10;

export type ArtUser = { frame?: string; bgPhoto?: string };

/** Which picture of ours a background is, or null for an imported photo or none. */
export const artBackground = (bgPhoto: string | undefined): ArtId | null => ART_BACKGROUNDS.find((b) => b.id === bgPhoto)?.art ?? null;

export function artIn({ frame, bgPhoto }: ArtUser): ArtId[] {
  const style = ART_FRAMES.find((s) => s.id === frame);
  const border: ArtId[] = frame === GARLAND.id ? ['garland'] : style ? artOf(style) : [];
  const background = artBackground(bgPhoto);
  return background ? [background, ...border] : border;
}

/** Width / height of the drawing. */
export const GARLAND_RATIO = 760 / 2600;

/** Where the flowers' left edge is centred on a shape, as shares of its box, and how far they lean to follow its side. */
const ANCHOR: Record<BgShapeId, { x: number; y: number; lean: number; size: number }> = {
  full: { x: 0, y: 0.5, lean: 0, size: 1 },
  square: { x: 0, y: 0.5, lean: 0, size: 1 },
  circle: { x: 0, y: 0.5, lean: 0, size: 0.9 },
  heart: { x: 0.03, y: 0.36, lean: -8, size: 0.8 },
  triangle: { x: 0.26, y: 0.5, lean: 26.5, size: 0.95 },
  star: { x: 0.14, y: 0.55, lean: 0, size: 0.9 },
};

export type Placed = { x: number; y: number; w: number; h: number; lean: number };

/**
 * Where the flowers go on a picture `width` x `height` (one slide of a carousel), at `percent` of Border width:
 * against the left side, halfway down. Null at 0. (x, y) is the top left before leaning about the middle of the left edge.
 */
export function placeGarland(shape: BgShapeId, width: number, height: number, percent: number): Placed | null {
  if (percent <= 0) return null;
  const box = shapeBox(shape, width, height);
  const at = ANCHOR[shape];
  const h = (Math.min(box.h, box.w * 1.35) * at.size * percent) / GARLAND_WIDTH;
  return { x: box.x + box.w * at.x, y: box.y + box.h * at.y - h / 2, w: h * GARLAND_RATIO, h, lean: at.lean };
}
