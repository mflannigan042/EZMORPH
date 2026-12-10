/**
 * Filter looks as 4x5 color matrices (Skia ColorMatrix format, row-major,
 * offsets in the 0..1 range). Adjustments are applied on top by `buildMatrix`.
 */
export type Look = { id: string; name: string; matrix: number[] };

const IDENTITY = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

const LR = 0.2126;
const LG = 0.7152;
const LB = 0.0722;

/** Saturation matrix: s = 1 is unchanged, 0 is grayscale. */
function saturate(s: number): number[] {
  const a = 1 - s;
  return [
    LR * a + s, LG * a, LB * a, 0, 0,
    LR * a, LG * a + s, LB * a, 0, 0,
    LR * a, LG * a, LB * a + s, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

/** Contrast around mid-gray: c = 1 is unchanged. */
function contrast(c: number): number[] {
  const t = (1 - c) / 2;
  return [c, 0, 0, 0, t, 0, c, 0, 0, t, 0, 0, c, 0, t, 0, 0, 0, 1, 0];
}

/** Brightness offset: b = 0 is unchanged, range about -0.4..0.4. */
function brightness(b: number): number[] {
  return [1, 0, 0, 0, b, 0, 1, 0, 0, b, 0, 0, 1, 0, b, 0, 0, 0, 1, 0];
}

/** Warm (positive) or cool (negative) tint. */
function warmth(w: number): number[] {
  return [1, 0, 0, 0, w * 0.6, 0, 1, 0, 0, w * 0.15, 0, 0, 1, 0, -w * 0.6, 0, 0, 0, 1, 0];
}

/** Multiply two 4x5 color matrices: result applies `b` first, then `a`. */
export function concat(a: number[], b: number[]): number[] {
  const out = new Array<number>(20).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += a[r * 5 + k] * b[k * 5 + c];
      if (c === 4) v += a[r * 5 + 4];
      out[r * 5 + c] = v;
    }
  }
  return out;
}

const chain = (...ms: number[][]) => ms.reduce((acc, m) => concat(m, acc), IDENTITY);

export const LOOKS: Look[] = [
  { id: 'original', name: 'Original', matrix: IDENTITY },
  { id: 'ember', name: 'Ember', matrix: chain(warmth(0.08), saturate(1.3), contrast(1.05)) },
  { id: 'tide', name: 'Tide', matrix: chain(warmth(-0.07), saturate(1.1), contrast(1.08)) },
  { id: 'mono', name: 'Mono', matrix: chain(saturate(0), contrast(1.15)) },
  { id: 'fade', name: 'Fade', matrix: chain(contrast(0.85), brightness(0.05), saturate(0.8)) },
  { id: 'vivid', name: 'Vivid', matrix: chain(saturate(1.6), contrast(1.12)) },
  { id: 'dusk', name: 'Dusk', matrix: chain(warmth(-0.04), saturate(1.2), brightness(-0.05), contrast(1.1)) },
  { id: 'film', name: 'Film', matrix: chain(warmth(0.05), contrast(0.95), brightness(0.03), saturate(0.9)) },
  { id: 'noir', name: 'Noir', matrix: chain(saturate(0), contrast(1.5), brightness(-0.06)) },
];

export type Adjustments = { brightness: number; contrast: number; saturation: number; warmth: number };

export const NO_ADJUSTMENTS: Adjustments = { brightness: 0, contrast: 0, saturation: 0, warmth: 0 };

/** Combine a look with slider adjustments (each slider runs -100..100). */
export function buildMatrix(lookId: string, adj: Adjustments): number[] {
  const look = LOOKS.find((l) => l.id === lookId) ?? LOOKS[0];
  return chain(
    look.matrix,
    brightness(adj.brightness / 250),
    contrast(1 + adj.contrast / 200),
    saturate(1 + adj.saturation / 100),
    warmth(adj.warmth / 1000),
  );
}
