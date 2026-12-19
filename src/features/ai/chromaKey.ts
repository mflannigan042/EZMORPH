/**
 * Turns a subject photographed on a flat pure-green background into a cut-out with a transparent
 * background. The AI's "cutout" edit draws the subject on green (it can't return transparency), and
 * this removes the green. Pure: no imports, so it is tested directly.
 *
 * Pixels are straight (not premultiplied) RGBA, 4 bytes each. The result keeps soft edges: a pixel
 * that is part green background gets partial transparency, and the green it picked up is taken out of
 * its colour so the cut-out has no green fringe.
 */

/** The background colour the AI is asked to use. */
export const KEY_RGB = [0, 255, 0] as const;

/**
 * How green a pixel is: green minus the larger of red and blue, 0..255. Pure background is 255 and a
 * photo's own colours are near 0, so this is also roughly how much background shows through. Pixels
 * below FADE_START stay solid and those above FADE_END are fully transparent.
 * Limit: a subject that is itself strongly green (a bright leaf) is partly removed too.
 */
const FADE_START = 20;
/** ...and where it is fully transparent. */
const FADE_END = 200;
/** How far from a see-through pixel a fully visible pixel still counts as "edge" and gets its green spill removed. */
const EDGE_RADIUS = 2;

export type KeyResult = {
  /** New straight RGBA bytes, same size as the input. */
  data: Uint8ClampedArray;
  /** Share of pixels that came out fully transparent, 0..1. */
  clear: number;
  /** Share of pixels that are fully visible, 0..1. */
  solid: number;
};

/** True when the result looks like a real cut-out: some background went, and a subject stayed. */
export function looksCutOut(r: Pick<KeyResult, 'clear' | 'solid'>): boolean {
  return r.clear >= 0.03 && r.solid >= 0.02;
}

/** Removes the green background. `width * height * 4` must equal `rgba.length`. */
export function chromaKey(rgba: ArrayLike<number>, width: number, height: number): KeyResult {
  const n = width * height;
  if (rgba.length !== n * 4) throw new Error('Pixel data does not match the size');
  const out = new Uint8ClampedArray(n * 4);
  const alpha = new Float32Array(n);

  // 1. How much of each pixel is background.
  for (let i = 0; i < n; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];
    const excess = g - Math.max(r, b);
    const t = Math.min(1, Math.max(0, (excess - FADE_START) / (FADE_END - FADE_START)));
    const a = (1 - t) * (rgba[i * 4 + 3] / 255);
    // A faint trace of background is dropped, so no ghost haze is left around the subject.
    alpha[i] = a < 0.05 ? 0 : a;
  }

  // 2. Take the background out of each colour, and remove leftover green near the edge.
  let clear = 0;
  let solid = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const a = alpha[i];
      const o = i * 4;
      if (a <= 0.004) {
        clear++;
        continue; // stays 0,0,0,0
      }
      let r = rgba[o];
      let g = rgba[o + 1];
      let b = rgba[o + 2];
      // Part of this pixel is green background: C = a*F + (1-a)*K, so F = (C - (1-a)*K) / a.
      const bgShare = 1 - a;
      if (bgShare > 0.004) {
        r = (r - bgShare * KEY_RGB[0]) / a;
        g = (g - bgShare * KEY_RGB[1]) / a;
        b = (b - bgShare * KEY_RGB[2]) / a;
      }
      if (nearClear(alpha, width, height, x, y)) {
        // Green light bouncing off the background tints the rim: pull green down to the other colours.
        const cap = Math.max(r, b);
        if (g > cap) g = cap;
      }
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = Math.round(a * 255);
      if (a >= 0.996) solid++;
    }
  }
  return { data: out, clear: clear / n, solid: solid / n };
}

/** Whether a see-through pixel is within EDGE_RADIUS of this one. */
function nearClear(alpha: Float32Array, width: number, height: number, x: number, y: number): boolean {
  const y0 = Math.max(0, y - EDGE_RADIUS);
  const y1 = Math.min(height - 1, y + EDGE_RADIUS);
  const x0 = Math.max(0, x - EDGE_RADIUS);
  const x1 = Math.min(width - 1, x + EDGE_RADIUS);
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) {
      if (alpha[yy * width + xx] < 0.5) return true;
    }
  }
  return false;
}
