/**
 * The outline the background can be cut to, and the room it leaves for the photo. Pure, so it can be tested.
 * `full` is the whole canvas.
 */
import { photoShapeBounds, photoShapePath } from '../collage/photoShapes.ts';

export const BG_SHAPES = [
  { id: 'full', label: 'Full' },
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
] as const;

export type BgShapeId = (typeof BG_SHAPES)[number]['id'];

type Box = { x: number; y: number; w: number; h: number };

/** The part of the shape's box the photo sits in, as left, top, right, bottom. Keeps enough shape in view. */
const ROOM: Record<Exclude<BgShapeId, 'full'>, [number, number, number, number]> = {
  circle: [0.146, 0.146, 0.854, 0.854],
  square: [0.08, 0.08, 0.92, 0.92],
  rectangle: [0.07, 0.1, 0.93, 0.9],
  triangle: [0.26, 0.5, 0.74, 0.96],
  star: [0.29, 0.29, 0.71, 0.71],
  heart: [0.21, 0.19, 0.79, 0.65],
};

/** A saved or unknown id reads as `full`; a see-through background has no shape to see. */
export const shapeOf = (id: string | undefined, kind?: string): BgShapeId =>
  kind === 'transparent' ? 'full' : (BG_SHAPES.find((s) => s.id === id)?.id ?? 'full');

/** The box the shape is drawn in, centred on a `width` x `height` canvas with a small margin. */
export function shapeBox(shape: BgShapeId, width: number, height: number): Box {
  if (shape === 'full') return { x: 0, y: 0, w: width, h: height };
  const m = Math.min(width, height) * 0.03;
  if (shape === 'rectangle') {
    const h = (height - 2 * m) * 0.72;
    return { x: m, y: (height - h) / 2, w: width - 2 * m, h };
  }
  return photoShapeBounds(shape, { x: m, y: m, w: width - 2 * m, h: height - 2 * m });
}

/** SVG path data for the shape, or null when the background fills the canvas. */
export function shapeOutline(shape: BgShapeId, width: number, height: number): string | null {
  if (shape === 'full') return null;
  return photoShapePath(shape, shapeBox(shape, width, height));
}

/** Where the photo (or the collage's cells) goes. */
export function shapeRoom(shape: BgShapeId, width: number, height: number): Box {
  const b = shapeBox(shape, width, height);
  if (shape === 'full') return b;
  const [left, top, right, bottom] = ROOM[shape];
  return { x: b.x + b.w * left, y: b.y + b.h * top, w: b.w * (right - left), h: b.h * (bottom - top) };
}
