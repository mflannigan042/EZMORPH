/** Moves a cell's contents to another cell, swapping when the target is occupied. */
export function moveCell<T extends { id: string }>(cells: T[], sourceId: string, targetId: string): T[] {
  const source = cells.findIndex((cell) => cell.id === sourceId);
  const target = cells.findIndex((cell) => cell.id === targetId);
  if (source < 0 || target < 0 || source === target) return cells;

  const next = cells.slice();
  [next[source], next[target]] = [next[target], next[source]];
  return next;
}

/** Where a picture sits away from its layout cell (fractions of the canvas), and how high it is stacked. */
export type Placement = { x?: number; y?: number; layer?: number };

type Box = { x: number; y: number; w: number; h: number };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Keeps an offset small enough that the middle of the picture stays on the canvas. */
export function clampOffset(rect: Box, x: number, y: number, width: number, height: number) {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  return { x: clamp(x, -cx / width, (width - cx) / width), y: clamp(y, -cy / height, (height - cy) / height) };
}

/** Where the middle of a cell's picture is on the canvas, 0..100 % across and down (what the sliders show). */
export const placeOf = (rect: Box, at: Placement, width: number, height: number) => ({
  x: ((rect.x + rect.w / 2) / width + (at.x ?? 0)) * 100,
  y: ((rect.y + rect.h / 2) / height + (at.y ?? 0)) * 100,
});

/** The offset that puts the middle of the picture at `percent` of the canvas. `rect` is the layout's own cell. */
export const offsetAt = (percent: number, start: number, side: number, whole: number) => percent / 100 - (start + side / 2) / whole;

/** The cell where its picture is now. */
export const placeRect = <R extends Box>(rect: R, at: Placement | undefined, width: number, height: number): R => ({
  ...rect,
  x: rect.x + (at?.x ?? 0) * width,
  y: rect.y + (at?.y ?? 0) * height,
});

// A picture nobody has stacked yet goes above the stacked ones, in cell order.
const height = (at: Placement | undefined, i: number) => at?.layer ?? 1000 + i;

/** Cell indexes from the bottom of the stack to the top. */
export const drawOrder = (cells: (Placement | undefined)[]): number[] =>
  cells.map((_, i) => i).sort((a, b) => height(cells[a], a) - height(cells[b], b));

/** The topmost cell under a point, or -1. */
export function topCellAt(rects: Box[], order: number[], x: number, y: number): number {
  for (let n = order.length - 1; n >= 0; n--) {
    const r = rects[order[n]];
    if (r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return order[n];
  }
  return -1;
}

/** Steps one picture up or down the stack. The same array comes back when it is already at that end. */
export function moveLayer<T extends Placement & { id: string }>(cells: T[], id: string, step: 1 | -1): T[] {
  const order = drawOrder(cells);
  const from = order.findIndex((i) => cells[i].id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= order.length) return cells;
  [order[from], order[to]] = [order[to], order[from]];
  return cells.map((c, i) => ({ ...c, layer: order.indexOf(i) + 1 }));
}
