/** Which photo the screen draws: the real one, or a smaller copy that is quicker. Pure, so it can be tested. */

/** Longest side of the copy, in pixels. More than any preview needs unless it is zoomed or cropped far in. */
export const COPY_PX = 2048;

/** The copy's size, or null when the photo is small enough to be used as it is. */
export function copySize(w: number, h: number): { w: number; h: number } | null {
  const k = COPY_PX / Math.max(w, h);
  // Close to the limit a copy saves nothing.
  return k > 0.8 ? null : { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

/** Whether the copy still looks sharp: `scale` is screen pixels per pixel of the real photo. */
export const copyIsSharp = (w: number, h: number, scale: number): boolean => {
  const copy = copySize(w, h);
  return copy !== null && copy.w / w >= scale * 0.95;
};
