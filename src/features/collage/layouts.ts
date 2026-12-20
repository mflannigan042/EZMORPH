/**
 * Collage layouts. Each one is a tree of splits that is turned into cells, so the cells tile the
 * canvas exactly by construction. No React or Skia here, so it can be tested directly.
 */

/** A cell as fractions of the canvas (0..1). */
type Cell = { x: number; y: number; w: number; h: number };
export type Layout = { id: string; count: number; cells: Cell[] };
export type Rect = { x: number; y: number; w: number; h: number };

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 9;

/** A split lays its parts side by side ('x') or one above the other ('y'); a part with no node is one cell. */
type Node = { dir: 'x' | 'y'; parts: { weight: number; node: Node | null }[] } | null;

const split = (dir: 'x' | 'y', weights: number[], kids: Node[] = []): Node => ({
  dir,
  parts: weights.map((weight, i) => ({ weight, node: kids[i] ?? null })),
});
const equal = (n: number) => Array<number>(n).fill(1);
const across = (n: number) => split('x', equal(n));
const down = (n: number) => split('y', equal(n));
/** Rows holding the given numbers of photos each, every row's photos the same width. */
const rowsOf = (counts: number[]) => split('y', equal(counts.length), counts.map(across));
const grid = (rows: number, cols: number) => rowsOf(Array<number>(rows).fill(cols));

function cellsOf(node: Node, box: Cell = { x: 0, y: 0, w: 1, h: 1 }): Cell[] {
  if (!node) return [box];
  const total = node.parts.reduce((sum, p) => sum + p.weight, 0);
  let before = 0;
  return node.parts.flatMap((p) => {
    // Edges come from running sums, so neighbours share an edge exactly.
    const from = before / total;
    const to = (before + p.weight) / total;
    before += p.weight;
    const part: Cell =
      node.dir === 'x'
        ? { x: box.x + box.w * from, y: box.y, w: box.w * (to - from), h: box.h }
        : { x: box.x, y: box.y + box.h * from, w: box.w, h: box.h * (to - from) };
    return cellsOf(p.node, part);
  });
}

// A big photo with its neighbours: wide one beside a stack, wide one over a row, and an L of small ones.
const heroLeft = (rest: Node) => split('x', [2, 1], [null, rest]);
const heroTop = (rest: Node) => split('y', [2, 1], [null, rest]);
const cornerL = (bottom: Node) => split('y', [2, 1], [split('x', [2, 1], [null, down(2)]), bottom]);

const SPECS: [id: string, node: Node][] = [
  ['side2', across(2)],
  ['stack2', down(2)],
  ['side2-wide', split('x', [2, 1])],
  ['side2-wide-right', split('x', [1, 2])],
  ['stack2-tall', split('y', [2, 1])],

  ['cols3', across(3)],
  ['rows3', down(3)],
  ['hero3-left', heroLeft(down(2))],
  ['hero3-top', heroTop(across(2))],
  ['hero3-right', split('x', [1, 2], [down(2), null])],
  ['mosaic2-1', rowsOf([2, 1])],

  ['grid2x2', grid(2, 2)],
  ['cols4', across(4)],
  ['rows4', down(4)],
  ['hero4-left', heroLeft(down(3))],
  ['hero4-top', heroTop(across(3))],
  ['brick4', split('y', [1, 1], [split('x', [2, 1]), split('x', [1, 2])])],
  ['mosaic1-3', rowsOf([1, 3])],

  ['cols5', across(5)],
  ['mosaic2-3', rowsOf([2, 3])],
  ['mosaic3-2', rowsOf([3, 2])],
  ['hero5-left', split('x', [1, 1], [null, grid(2, 2)])],
  ['hero5-top', heroTop(across(4))],
  ['corner5', cornerL(across(2))],

  ['pyramid6', rowsOf([1, 2, 3])],
  ['grid2x3', grid(2, 3)],
  ['grid3x2', grid(3, 2)],
  ['mosaic2-4', rowsOf([2, 4])],
  ['corner6', cornerL(across(3))],

  ['mosaic3-4', rowsOf([3, 4])],
  ['mosaic2-3-2', rowsOf([2, 3, 2])],
  ['hero7-left', split('x', [1, 1], [null, grid(3, 2)])],

  ['grid2x4', grid(2, 4)],
  ['grid4x2', grid(4, 2)],
  ['mosaic3-2-3', rowsOf([3, 2, 3])],

  ['grid3x3', grid(3, 3)],
  ['mosaic4-5', rowsOf([4, 5])],
  ['mosaic2-3-4', rowsOf([2, 3, 4])],
  ['hero9-left', split('x', [1, 1], [null, grid(4, 2)])],
];

export const LAYOUTS: readonly Layout[] = SPECS.map(([id, node]) => {
  const cells = cellsOf(node);
  return { id, count: cells.length, cells };
});

export const layoutsFor = (count: number): Layout[] => LAYOUTS.filter((l) => l.count === count);

const EDGE = 1e-9;

/**
 * The layout's cells in pixels on a `width` x `height` canvas. A cell edge on the canvas boundary is
 * pulled in by `margin`, an edge shared with another cell by half the gap, so neighbours end up one gap apart.
 */
export function cellRects(layout: Layout, width: number, height: number, gap: number, margin: number): Rect[] {
  const half = gap / 2;
  return layout.cells.map((c) => {
    const left = c.x < EDGE ? margin : half;
    const top = c.y < EDGE ? margin : half;
    const right = c.x + c.w > 1 - EDGE ? margin : half;
    const bottom = c.y + c.h > 1 - EDGE ? margin : half;
    return {
      x: c.x * width + left,
      y: c.y * height + top,
      w: Math.max(0, c.w * width - left - right),
      h: Math.max(0, c.h * height - top - bottom),
    };
  });
}

/** Index of the cell under a point (pixels), or -1. Where rounding makes two cells touch, the first wins. */
export function cellAt(rects: Rect[], x: number, y: number): number {
  return rects.findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}

/** Keeps the current layout when it fits the count, otherwise the first layout for that count. */
export function pickLayout(currentId: string | null, count: number): Layout {
  const n = Math.min(MAX_PHOTOS, Math.max(MIN_PHOTOS, count));
  return LAYOUTS.find((l) => l.id === currentId && l.count === n) ?? layoutsFor(n)[0];
}

const SAME = 1e-6;
const distinct = (values: number[]) => values.filter((v, i) => values.findIndex((u) => Math.abs(u - v) < SAME) === i);
const same = (a: number, b: number) => Math.abs(a - b) < SAME;

/** Photos per row when the layout is full-width rows of equal height whose photos are all one width, else null. */
function bandCounts(cells: Cell[]): number[] | null {
  const bands = distinct(cells.map((c) => c.y)).sort((a, b) => a - b);
  const counts = bands.map((y) => cells.filter((c) => same(c.y, y)));
  const ok = counts.every((row) => row.every((c) => same(c.w, row[0].w) && same(c.h, row[0].h)) && same(row[0].h, counts[0][0].h));
  return ok ? counts.map((row) => row.length) : null;
}

/**
 * A plain-words name for a layout, for its button label: "2 side by side", "3 by 3", "2 over 3" or
 * "1 large and 2 small, on the left". Names are unique among the layouts for one photo count.
 */
export function layoutName(layout: Layout): string {
  const { cells, count } = layout;
  const areas = cells.map((c) => c.w * c.h);
  const sizes = distinct(areas).sort((a, b) => b - a);
  if (sizes.length === 1) {
    const cols = distinct(cells.map((c) => c.x)).length;
    const rows = distinct(cells.map((c) => c.y)).length;
    if (rows === 1) return `${count} side by side`;
    if (cols === 1) return `${count} stacked`;
    return rows === cols ? `${rows} by ${cols}` : `${cols} across, ${rows} down`;
  }
  const bands = bandCounts(cells);
  if (bands) return bands.join(' over ');

  const tally = sizes.map((s) => areas.filter((a) => same(a, s)).length);
  const mix =
    sizes.length === 2
      ? `${tally[0]} large and ${tally[1]} small`
      : sizes.length === 3
        ? `${tally[0]} large, ${tally[1]} medium and ${tally[2]} small`
        : `${count} different sizes`;
  // Where the first of the largest cells sits.
  const big = cells[areas.findIndex((a) => same(a, sizes[0]))];
  const cx = big.x + big.w / 2;
  const cy = big.y + big.h / 2;
  const v = cy < 0.4 ? 'top' : cy > 0.6 ? 'bottom' : '';
  const h = cx < 0.4 ? 'left' : cx > 0.6 ? 'right' : '';
  if (v && h) return `${mix}, large one in the ${v} ${h}`;
  if (v) return `${mix}, large one at the ${v}`;
  return h ? `${mix}, large one on the ${h}` : mix;
}
