/**
 * A crop the person drew: where it starts and how big it is, as shares (0..1) of the photo as it is shown (turned and
 * flipped). Pure maths, so the crop box, the preview and the export agree and can be tested.
 */
export type CropBox = { x: number; y: number; w: number; h: number };

/** No crop, a shape to crop to (width / height, as large as fits), or a box the person drew. */
export type Crop = number | null | CropBox;

export const isBox = (c: Crop): c is CropBox => typeof c === 'object' && c !== null;

export const WHOLE: CropBox = { x: 0, y: 0, w: 1, h: 1 };

/** The smallest side a crop may have, as a share of the photo. */
export const MIN_SIDE = 0.05;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v));

/** A saved box, or null when it isn't a usable one. */
export function parseBox(v: unknown): CropBox | null {
  const b = v as Partial<CropBox> | null | undefined;
  if (!b || ![b.x, b.y, b.w, b.h].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  const w = clamp(b.w as number, MIN_SIDE, 1);
  const h = clamp(b.h as number, MIN_SIDE, 1);
  return { x: clamp(b.x as number, 0, 1 - w), y: clamp(b.y as number, 0, 1 - h), w, h };
}

/** The box a crop covers on a photo of `ow` x `oh`. `cropX` and `cropY` (-100..100) place a crop that has only a shape. */
export function boxOf(ow: number, oh: number, crop: Crop, cropX: number, cropY: number): CropBox {
  if (isBox(crop)) return crop;
  if (!crop) return WHOLE;
  const w = Math.min(1, (oh * crop) / ow);
  const h = Math.min(1, ow / crop / oh);
  return { x: ((1 - w) / 2) * (1 + cropX / 100), y: ((1 - h) / 2) * (1 + cropY / 100), w, h };
}

/** What is being dragged: the middle, or an edge or corner named by its sides (-1 left or top, 1 right or bottom, 0 neither). */
export type Grip = { x: -1 | 0 | 1; y: -1 | 0 | 1 };

/** The grip under a point, all in screen pixels: corners first, then edges, then the middle. Null outside the box. */
export function gripAt(px: number, py: number, box: CropBox, width: number, height: number, reach = 26): Grip | null {
  const [l, t, r, b] = [box.x * width, box.y * height, (box.x + box.w) * width, (box.y + box.h) * height];
  if (px < l - reach || px > r + reach || py < t - reach || py > b + reach) return null;
  // In a small box the middle third stays free for moving it.
  const rx = Math.min(reach, (r - l) / 3);
  const ry = Math.min(reach, (b - t) / 3);
  const x = px < l + rx ? -1 : px > r - rx ? 1 : 0;
  const y = py < t + ry ? -1 : py > b - ry ? 1 : 0;
  return { x, y };
}

/**
 * The box after dragging a grip by (`dx`, `dy`), as shares of the photo. It never leaves the photo or gets smaller than
 * MIN_SIDE. `shape` keeps width / height, in shares, while resizing; null resizes freely.
 */
export function dragBox(from: CropBox, grip: Grip, dx: number, dy: number, shape: number | null): CropBox {
  if (!grip.x && !grip.y) return { ...from, x: clamp(from.x + dx, 0, 1 - from.w), y: clamp(from.y + dy, 0, 1 - from.h) };
  const right = from.x + from.w;
  const bottom = from.y + from.h;
  // How far each side may reach with the opposite one held still.
  const roomW = grip.x < 0 ? right : 1 - from.x;
  const roomH = grip.y < 0 ? bottom : 1 - from.y;
  let w = grip.x ? clamp(from.w + grip.x * dx, MIN_SIDE, roomW) : from.w;
  let h = grip.y ? clamp(from.h + grip.y * dy, MIN_SIDE, roomH) : from.h;
  if (!shape) {
    return { x: grip.x < 0 ? right - w : from.x, y: grip.y < 0 ? bottom - h : from.y, w, h };
  }
  // A corner follows whichever direction moved more. An edge grows the other side evenly about the middle.
  const cx = from.x + from.w / 2;
  const cy = from.y + from.h / 2;
  const maxW = grip.x ? roomW : 2 * Math.min(cx, 1 - cx);
  const maxH = grip.y ? roomH : 2 * Math.min(cy, 1 - cy);
  const byWidth = grip.x && (!grip.y || Math.abs(w - from.w) >= Math.abs(h - from.h) * shape);
  w = byWidth ? w : h * shape;
  const least = Math.max(MIN_SIDE, MIN_SIDE * shape);
  w = clamp(w, Math.min(least, maxW, maxH * shape), Math.min(maxW, maxH * shape));
  h = w / shape;
  return {
    x: grip.x < 0 ? right - w : grip.x > 0 ? from.x : cx - w / 2,
    y: grip.y < 0 ? bottom - h : grip.y > 0 ? from.y : cy - h / 2,
    w,
    h,
  };
}

/** The box after the photo is turned a quarter, so it stays on the same part of the picture. */
export const turnBox = (b: CropBox, delta: 90 | -90): CropBox =>
  delta === 90 ? { x: 1 - b.y - b.h, y: b.x, w: b.h, h: b.w } : { x: b.y, y: 1 - b.x - b.w, w: b.h, h: b.w };

export const flipBox = (b: CropBox, across: 'h' | 'v'): CropBox => (across === 'h' ? { ...b, x: 1 - b.x - b.w } : { ...b, y: 1 - b.y - b.h });
