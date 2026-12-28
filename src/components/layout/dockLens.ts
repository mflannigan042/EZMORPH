/** Where things sit in the phone's tool strip. Pure, so it can be tested. */

/** Every button is this wide, so the glass keeps its shape as it slides. "Resize & crop" fits with room at the glass's rounded sides. */
export const ITEM_W = 112;
/** Room before the first button and after the last. */
export const EDGE = 6;

/** The left edge of button `index` in the strip. */
export const itemLeft = (index: number): number => EDGE + index * ITEM_W;

export const stripWidth = (count: number): number => count * ITEM_W + 2 * EDGE;

/**
 * Where to scroll so button `index` is wholly in sight with part of its neighbor, or null when it already is.
 * `x` is the scroll position now and `view` the width in sight.
 */
export function scrollToShow(index: number, x: number, view: number, count: number): number | null {
  const [left, right] = [itemLeft(index), itemLeft(index) + ITEM_W];
  if (left >= x && right <= x + view) return null;
  const peek = Math.max(0, Math.min(36, (view - ITEM_W) / 2));
  const to = left < x ? left - peek : right + peek - view;
  return Math.max(0, Math.min(Math.max(0, stripWidth(count) - view), to));
}
