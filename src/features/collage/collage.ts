/**
 * Collage layouts and the maths to place photos in them. Pure, no imports, so it is tested directly and
 * the preview and the export (both drawn by `CollageScene`) agree.
 */

/** A cell in unit coordinates: 0..1 across and down the whole collage. */
export type Cell = { x: number; y: number; w: number; h: number };
export type CollageLayout = { id: string; name: string; count: number; cells: Cell[] };

/** Rows of equal-width cells. `counts[i]` is how many cells row i has; `heights` are the row heights (default equal). */
function rows(counts: number[], heights?: number[]): Cell[] {
  const total = heights ? heights.reduce((a, b) => a + b, 0) : counts.length;
  const out: Cell[] = [];
  let y = 0;
  counts.forEach((n, r) => {
    const h = (heights ? heights[r] : 1) / total;
    for (let c = 0; c < n; c++) out.push({ x: c / n, y, w: 1 / n, h });
    y += h;
  });
  return out;
}

/** The same, turned on its side: columns of equal-height cells. */
function cols(counts: number[], widths?: number[]): Cell[] {
  return rows(counts, widths).map((c) => ({ x: c.y, y: c.x, w: c.h, h: c.w }));
}

const layout = (id: string, name: string, cells: Cell[]): CollageLayout => ({ id, name, count: cells.length, cells });

/** Two columns with unequal widths, e.g. [2, 1] is a wide left photo and a narrow right one. */
const split2 = (a: number, b: number): Cell[] => {
  const t = a + b;
  return [{ x: 0, y: 0, w: a / t, h: 1 }, { x: a / t, y: 0, w: b / t, h: 1 }];
};

export const LAYOUTS: CollageLayout[] = [
  layout('2-side', 'Side by side', rows([2])),
  layout('2-stack', 'Stacked', cols([2])),
  layout('2-wide-left', 'Wide left', split2(2, 1)),
  layout('2-wide-right', 'Wide right', split2(1, 2)),

  layout('3-cols', 'Three across', rows([3])),
  layout('3-rows', 'Three down', rows([1, 1, 1])),
  layout('3-big-left', 'Big left', [{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }]),
  layout('3-big-right', 'Big right', [{ x: 0.5, y: 0, w: 0.5, h: 1 }, { x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.5, w: 0.5, h: 0.5 }]),
  layout('3-big-top', 'Big top', rows([1, 2])),
  layout('3-big-bottom', 'Big bottom', rows([2, 1])),

  layout('4-grid', 'Four squares', rows([2, 2])),
  layout('4-cols', 'Four across', rows([4])),
  layout('4-rows', 'Four down', rows([1, 1, 1, 1])),
  layout('4-big-top', 'Big top, three below', rows([1, 3], [2, 1])),
  layout('4-big-left', 'Big left, three right', [
    { x: 0, y: 0, w: 2 / 3, h: 1 },
    { x: 2 / 3, y: 0, w: 1 / 3, h: 1 / 3 },
    { x: 2 / 3, y: 1 / 3, w: 1 / 3, h: 1 / 3 },
    { x: 2 / 3, y: 2 / 3, w: 1 / 3, h: 1 / 3 },
  ]),

  layout('5-2-3', 'Two over three', rows([2, 3])),
  layout('5-3-2', 'Three over two', rows([3, 2])),
  layout('5-big-left', 'Big left, four right', [
    { x: 0, y: 0, w: 0.5, h: 1 },
    { x: 0.5, y: 0, w: 0.25, h: 0.5 },
    { x: 0.75, y: 0, w: 0.25, h: 0.5 },
    { x: 0.5, y: 0.5, w: 0.25, h: 0.5 },
    { x: 0.75, y: 0.5, w: 0.25, h: 0.5 },
  ]),

  layout('6-3x2', 'Six, three across', rows([3, 3])),
  layout('6-2x3', 'Six, two across', rows([2, 2, 2])),
  layout('6-1-2-3', 'Pyramid', rows([1, 2, 3])),

  layout('7-3-4', 'Three over four', rows([3, 4])),
  layout('7-2-3-2', 'Two, three, two', rows([2, 3, 2])),

  layout('8-4x2', 'Eight, four across', rows([4, 4])),
  layout('8-2x4', 'Eight, two across', rows([2, 2, 2, 2])),

  layout('9-3x3', 'Nine squares', rows([3, 3, 3])),
];

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 9;

/** The layouts that hold exactly `count` photos. */
export const layoutsFor = (count: number): CollageLayout[] => LAYOUTS.filter((l) => l.count === count);

export const layoutById = (id: string): CollageLayout => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];

export type Rect = { x: number; y: number; w: number; h: number };

const EDGE = 1e-6;

/**
 * Pixel rectangles for a layout. `gap` is the space between neighbouring photos and `margin` the space
 * around the outside, both in pixels. Every size is at least 1 px.
 */
export function cellRects(l: CollageLayout, width: number, height: number, gap: number, margin: number): Rect[] {
  return l.cells.map((c) => {
    const left = c.x * width + (c.x < EDGE ? margin : gap / 2);
    const top = c.y * height + (c.y < EDGE ? margin : gap / 2);
    const right = (c.x + c.w) * width - (c.x + c.w > 1 - EDGE ? margin : gap / 2);
    const bottom = (c.y + c.h) * height - (c.y + c.h > 1 - EDGE ? margin : gap / 2);
    return { x: left, y: top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) };
  });
}

/**
 * Where to draw a photo so it fills its cell: scaled to cover, then zoomed (1 to 3) and moved.
 * `panX` and `panY` run from -1 (photo's left or top edge at the cell's edge) to 1 (right or bottom edge);
 * 0 centres it. The result is relative to the cell's top-left corner and may extend past the cell, which is clipped.
 */
export function coverRect(sw: number, sh: number, cw: number, ch: number, zoom = 1, panX = 0, panY = 0): Rect {
  const s = Math.max(cw / sw, ch / sh) * Math.max(1, zoom);
  const w = sw * s;
  const h = sh * s;
  const clamp = (v: number) => Math.min(1, Math.max(-1, v));
  return { x: 0 - ((w - cw) / 2) * (1 + clamp(panX)), y: 0 - ((h - ch) / 2) * (1 + clamp(panY)), w, h };
}

/** Index of the cell under a point (pixels), or -1. When cells overlap by rounding, the first wins. */
export function cellAt(rects: Rect[], x: number, y: number): number {
  return rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}
