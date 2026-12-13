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

/** Classic sepia tone. */
const SEPIA = [0.393, 0.769, 0.189, 0, 0, 0.349, 0.686, 0.168, 0, 0, 0.272, 0.534, 0.131, 0, 0, 0, 0, 0, 1, 0];

/** Lifts the blacks for a soft, matte finish. */
function lift(l: number): number[] {
  const k = 1 - l;
  return [k, 0, 0, 0, l, 0, k, 0, 0, l, 0, 0, k, 0, l, 0, 0, 0, 1, 0];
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
  { id: 'golden', name: 'Golden', matrix: chain(warmth(0.12), saturate(1.15), brightness(0.03), contrast(1.04)) },
  { id: 'frost', name: 'Frost', matrix: chain(warmth(-0.12), saturate(0.85), brightness(0.04)) },
  { id: 'matte', name: 'Matte', matrix: chain(lift(0.08), contrast(0.92), saturate(0.9)) },
  { id: 'crisp', name: 'Crisp', matrix: chain(contrast(1.22), saturate(1.08), brightness(-0.02)) },
  { id: 'sepia', name: 'Sepia', matrix: chain(SEPIA, contrast(1.05)) },
  { id: 'retro', name: 'Retro', matrix: chain(lift(0.06), warmth(0.07), saturate(0.75), contrast(1.06)) },
];

/** Magenta (positive) or green (negative) tint. */
function tint(t: number): number[] {
  return [1, 0, 0, 0, t, 0, 1, 0, 0, -t, 0, 0, 1, 0, t, 0, 0, 0, 1, 0];
}

/**
 * Slider values. Brightness, contrast, saturation, warmth and tint run -100..100;
 * fade, vignette and sharpen run 0..100. Vignette and sharpen are drawn by the
 * canvas, not the color matrix.
 */
export type Adjustments = {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  tint: number;
  fade: number;
  vignette: number;
  sharpen: number;
};

export const NO_ADJUSTMENTS: Adjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  tint: 0,
  fade: 0,
  vignette: 0,
  sharpen: 0,
};

/** Combine a look with the color sliders. */
export function buildMatrix(lookId: string, adj: Adjustments): number[] {
  const look = LOOKS.find((l) => l.id === lookId) ?? LOOKS[0];
  return chain(
    look.matrix,
    brightness(adj.brightness / 250),
    contrast(1 + adj.contrast / 200),
    saturate(1 + adj.saturation / 100),
    warmth(adj.warmth / 1000),
    tint(adj.tint / 2000),
    lift(adj.fade / 650),
  );
}
