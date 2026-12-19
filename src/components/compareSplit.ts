/** Where the divider sits as a share of the view's width: `x` pixels from the left, kept within 0..1. */
export function clampSplit(x: number, width: number): number {
  if (!(width > 0)) return 0.5;
  return Math.min(1, Math.max(0, x / width));
}
