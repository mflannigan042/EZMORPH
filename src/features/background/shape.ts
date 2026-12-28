/**
 * The outline the background can be cut to, and the room it leaves for the photo. Pure, so it can be tested.
 * `full` is the whole canvas.
 */
import { photoShapeBounds, photoShapePath } from '../collage/photoShapes.ts';

export const BG_SHAPES = [
  { id: 'full', label: 'Full' },
  { id: 'circle', label: 'Circle' },
  { id: 'square', label: 'Square' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
] as const;

export type BgShapeId = (typeof BG_SHAPES)[number]['id'];

type Box = { x: number; y: number; w: number; h: number };

/** The part of the shape's box a collage's cells sit in, as left, top, right, bottom: whole pictures, inside the shape. */
const ROOM: Record<Exclude<BgShapeId, 'full'>, [number, number, number, number]> = {
  circle: [0.146, 0.146, 0.854, 0.854],
  square: [0.08, 0.08, 0.92, 0.92],
  triangle: [0.26, 0.5, 0.74, 0.96],
  star: [0.29, 0.29, 0.71, 0.71],
  heart: [0.21, 0.205, 0.79, 0.65],
};

/** The part of the shape's box the editor's photo fits. The photo is big and the shape's own edge trims it. */
const PHOTO_ROOM: typeof ROOM = {
  circle: [0, 0, 1, 1],
  square: [0, 0, 1, 1],
  triangle: [0.02, 0.2, 0.98, 0.98],
  star: [0.02, 0.06, 0.98, 0.94],
  heart: [0.04, 0.04, 0.96, 0.86],
};

/** Where the shape itself is in its box. */
const EXTENT: typeof ROOM = {
  circle: [0, 0, 1, 1],
  square: [0, 0, 1, 1],
  triangle: [0.02, 0.02, 0.98, 0.98],
  star: [0.043, 0.02, 0.957, 0.888],
  heart: [0.04, 0.06, 0.96, 0.9],
};

/** A saved or unknown id reads as `full`; a see-through background has no shape to see. */
export const shapeOf = (id: string | undefined, kind?: string): BgShapeId =>
  kind === 'transparent' ? 'full' : (BG_SHAPES.find((s) => s.id === id)?.id ?? 'full');

/** The box the shape is drawn in, centred on a `width` x `height` canvas with a small margin. */
export function shapeBox(shape: BgShapeId, width: number, height: number): Box {
  if (shape === 'full') return { x: 0, y: 0, w: width, h: height };
  const m = Math.min(width, height) * 0.03;
  return photoShapeBounds(shape, { x: m, y: m, w: width - 2 * m, h: height - 2 * m });
}

/** SVG path data for the shape, or null when the background fills the canvas. */
export function shapeOutline(shape: BgShapeId, width: number, height: number): string | null {
  if (shape === 'full') return null;
  return photoShapePath(shape, shapeBox(shape, width, height));
}

/** Where the editor's photo goes: nearly the whole shape. */
export const photoRoom = (shape: BgShapeId, width: number, height: number): Box => roomIn(PHOTO_ROOM, shape, width, height);

/** What the shape covers of the canvas. */
export const shapeExtent = (shape: BgShapeId, width: number, height: number): Box => roomIn(EXTENT, shape, width, height);

/** These leave both top corners of the preview empty, so its buttons can float there and the shape gets their room too. */
export const clearsCorners = (shape: BgShapeId): boolean => shape === 'triangle' || shape === 'star';

/** Where a collage's cells go. */
export const shapeRoom = (shape: BgShapeId, width: number, height: number): Box => roomIn(ROOM, shape, width, height);

/** Narrow shapes get a thinner border for the same Border width, so it doesn't use up the room for the photo. */
const BORDER: Record<BgShapeId, number> = { full: 1, circle: 1, square: 1, heart: 0.8, triangle: 0.7, star: 0.5 };
export const borderPad = (shape: BgShapeId, short: number, percent: number): number => Math.round((short * percent * BORDER[shape]) / 100);

/** How far the photo can be dragged past its usual limit, as a share of its size: a shape trims it, so people choose what shows. */
export const photoSlack = (shape: BgShapeId): number => (shape === 'full' ? 0 : 0.3);

/**
 * How much bigger the preview may be drawn so the shape, not the empty canvas around it, fills a pane, and how far to
 * move it (at that size) to put the shape in the middle. `width` x `height` is the canvas as it fits the pane.
 */
export function shapeCloseUp(shape: BgShapeId, width: number, height: number, pane: { w: number; h: number }): { scale: number; x: number; y: number } {
  if (shape === 'full' || width <= 0 || height <= 0) return { scale: 1, x: 0, y: 0 };
  const b = shapeExtent(shape, width, height);
  const scale = Math.max(1, Math.min(pane.w / b.w, pane.h / b.h));
  return { scale, x: (width / 2 - b.x - b.w / 2) * scale, y: (height / 2 - b.y - b.h / 2) * scale };
}

function roomIn(rooms: typeof ROOM, shape: BgShapeId, width: number, height: number): Box {
  const b = shapeBox(shape, width, height);
  if (shape === 'full') return b;
  const [left, top, right, bottom] = rooms[shape];
  return { x: b.x + b.w * left, y: b.y + b.h * top, w: b.w * (right - left), h: b.h * (bottom - top) };
}
