/** The preview of a carousel: one slide at the size any other photo has, and the rest a scroll away. Pure, so it can be tested. */

/** Slide `ratio` (width / height) as large as fits, and the room at each side that centers it. */
export function slideFit(ratio: number, room: { w: number; h: number }, pane: number): { w: number; h: number; inset: number } {
  const w = Math.max(0, Math.min(room.w, room.h * ratio));
  return { w, h: w / ratio, inset: Math.max(0, (pane - w) / 2) };
}

/** The slide in the middle at scroll position `x`. */
export const slideAt = (x: number, slideW: number, slides: number): number =>
  slideW > 0 ? Math.min(slides - 1, Math.max(0, Math.round(x / slideW))) : 0;

/** The slide a spot on the strip is on, from its share (0..1) of the strip's width. */
export const slideOf = (share: number, slides: number): number => Math.min(slides - 1, Math.max(0, Math.floor(share * slides)));
