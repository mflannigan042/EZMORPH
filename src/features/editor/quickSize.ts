/** How big a filter is worked out while something is moving. Pure, so it can be tested. */

/** Fewest and most pixels of the quick picture, and where it starts. */
export const QUICK = { least: 50_000, most: 4_000_000, first: 260_000 } as const;
/** A step should take about this long, in milliseconds. */
const GOAL = 22;

/** The next number of pixels, from how long the last ones took: a quick device soon draws every step in full. */
export function nextBudget(pixels: number, ms: number): number {
  const change = Math.min(2, Math.max(0.35, GOAL / Math.max(1, ms)));
  // Close enough: don't change the sharpness on every step.
  if (change > 0.75 && change < 1.35) return pixels;
  return Math.round(Math.min(QUICK.most, Math.max(QUICK.least, pixels * change)));
}

/** The full picture is drawn in this many bands, so no single one holds up the screen. */
export const bandCount = (area: number, budget: number): number => Math.min(16, Math.max(1, Math.ceil(area / budget)));

/** How much smaller a blurred picture can be drawn and still look the same: `blur` is in screen pixels. */
export const softScale = (blur: number): number => Math.min(1, Math.max(0.2, 5 / Math.max(0.01, blur)));

/** How much smaller than the screen's own pixels to draw `area` of them. 1 is full size. */
export const quickScale = (area: number, budget: number): number => (area <= budget ? 1 : Math.sqrt(budget / area));
