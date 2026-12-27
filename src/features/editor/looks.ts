/**
 * Filter looks as 4x5 color matrices (Skia ColorMatrix format, row-major,
 * offsets in the 0..1 range). Adjustments are applied on top by `buildMatrix`.
 */
export type Look = { id: string; name: string; matrix: number[]; category: string };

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

/** Exposure in stops: +1 doubles the light, -1 halves it. */
function exposure(stops: number): number[] {
  const k = Math.pow(2, stops);
  return [k, 0, 0, 0, 0, 0, k, 0, 0, 0, 0, 0, k, 0, 0, 0, 0, 0, 1, 0];
}

/** Rotates every hue by `deg` degrees and keeps the brightness. */
function hue(deg: number): number[] {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const n = Math.sin(a);
  return [
    LR + c * (1 - LR) - n * LR, LG - c * LG - n * LG, LB - c * LB + n * (1 - LB), 0, 0,
    LR - c * LR + n * 0.143, LG + c * (1 - LG) + n * 0.14, LB - c * LB - n * 0.283, 0, 0,
    LR - c * LR - n * (1 - LR), LG - c * LG + n * LG, LB + c * (1 - LB) + n * LB, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

/** Per-channel gain and offset: the way to tint shadows and highlights differently. */
function gainOffset(g: readonly [number, number, number], o: readonly [number, number, number]): number[] {
  return [g[0], 0, 0, 0, o[0], 0, g[1], 0, 0, o[1], 0, 0, g[2], 0, o[2], 0, 0, 0, 1, 0];
}

/** Pushes warm colors further from cool ones and leaves grays alone, so a blue tint after it doesn't turn skin gray. */
function keepWarm(k: number): number[] {
  // How warm a color is: red less the average of green and blue.
  const row = (i: number, by: number) => [i === 0 ? 1 + by : by, (i === 1 ? 1 : 0) - by / 2, (i === 2 ? 1 : 0) - by / 2, 0, 0];
  return [...row(0, 1.5 * k), ...row(1, -0.25 * k), ...row(2, -0.55 * k), 0, 0, 0, 1, 0];
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Maps brightness onto a two-colour gradient: black becomes `shadow`, white becomes `light`. */
function duotone(shadow: string, light: string): number[] {
  const lo = hexRgb(shadow);
  const hi = hexRgb(light);
  const row = (i: number) => [(hi[i] - lo[i]) * LR, (hi[i] - lo[i]) * LG, (hi[i] - lo[i]) * LB, 0, lo[i]];
  return [...row(0), ...row(1), ...row(2), 0, 0, 0, 1, 0];
}

/**
 * One look written as a handful of numbers. Fields left out do nothing.
 * e exposure in stops, c contrast (1 = same), b brightness, s saturation (1 = same, 0 = mono),
 * w warmth (+ warm, - cool), t tint (+ magenta, - green), l lifted blacks, h hue turn in degrees,
 * k keeps skin and other warm colors warm under a blue tint, g channel gains, o channel offsets, d duotone [shadow, light].
 */
type Recipe = {
  e?: number;
  c?: number;
  b?: number;
  s?: number;
  w?: number;
  t?: number;
  l?: number;
  h?: number;
  k?: number;
  g?: [number, number, number];
  o?: [number, number, number];
  d?: [string, string];
};

function fromRecipe(r: Recipe): number[] {
  const steps: number[][] = [];
  if (r.e) steps.push(exposure(r.e));
  if (r.h) steps.push(hue(r.h));
  if (r.s !== undefined) steps.push(saturate(r.s));
  if (r.c !== undefined) steps.push(contrast(r.c));
  if (r.b) steps.push(brightness(r.b));
  if (r.w) steps.push(warmth(r.w));
  if (r.t) steps.push(tint(r.t));
  if (r.k) steps.push(keepWarm(r.k));
  if (r.g || r.o) steps.push(gainOffset(r.g ?? [1, 1, 1], r.o ?? [0, 0, 0]));
  if (r.l) steps.push(lift(r.l));
  if (r.d) steps.push(duotone(r.d[0], r.d[1]));
  return chain(...steps);
}

const CLASSIC_LOOKS: Omit<Look, 'category'>[] = [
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

/** The filter families, in the order the Filter tab shows them. */
export const LOOK_CATEGORIES = [
  'Classic',
  'Warm',
  'Cool',
  'Black & white',
  'Duotone',
  'Film',
  'Cinematic',
  'Bright & soft',
  'Vivid',
  'Vintage',
  'Creative',
  'Time of day',
  'Everyday',
  'Underwater',
] as const;
export type LookCategory = (typeof LOOK_CATEGORIES)[number];

/** Every look after the classics, as [name, recipe] under its family. All original; no filter is copied from another app. */
const FAMILIES: Record<Exclude<LookCategory, 'Classic'>, [string, Recipe][]> = {
  Warm: [
    ['Amber', { w: 0.1, s: 1.15, c: 1.05 }],
    ['Honey', { w: 0.07, s: 1.1, b: 0.03, l: 0.03 }],
    ['Terracotta', { w: 0.09, s: 1.2, c: 1.1, g: [1.04, 0.98, 0.92] }],
    ['Sunbaked', { w: 0.12, s: 1.3, c: 1.08, e: 0.1 }],
    ['Copper', { w: 0.08, s: 0.95, c: 1.12, g: [1.06, 0.97, 0.9] }],
    ['Marmalade', { w: 0.14, s: 1.35, b: 0.02 }],
    ['Cider', { w: 0.06, s: 1.05, l: 0.04, c: 0.98 }],
    ['Biscuit', { w: 0.05, s: 0.85, l: 0.05, e: 0.08 }],
    ['Campfire', { w: 0.13, s: 1.1, c: 1.15, b: -0.03 }],
    ['Saffron', { w: 0.1, s: 1.4, c: 1.04 }],
    ['Rust Belt', { w: 0.08, s: 0.8, c: 1.2, g: [1.05, 0.97, 0.9], b: -0.02 }],
    ['Toasted', { w: 0.09, s: 0.9, l: 0.06, c: 1.02 }],
    ['Low Embers', { w: 0.11, s: 1.2, e: -0.2, c: 1.15 }],
    ['Warm Glow', { w: 0.06, s: 1.05, e: 0.15, l: 0.02 }],
  ],
  Cool: [
    ['Glacier', { w: -0.12, s: 0.9, e: 0.08 }],
    ['Harbor', { w: -0.08, s: 1.1, c: 1.1 }],
    ['Slate', { w: -0.06, s: 0.7, c: 1.15 }],
    ['Arctic', { w: -0.14, s: 0.8, e: 0.15, l: 0.02 }],
    ['Steel', { w: -0.1, s: 0.6, c: 1.2, b: -0.02 }],
    ['Lagoon', { w: -0.07, s: 1.35, g: [0.96, 1.02, 1.06] }],
    ['Pacific', { w: -0.09, s: 1.25, c: 1.12 }],
    ['Mist', { w: -0.05, s: 0.75, l: 0.07, e: 0.1 }],
    ['Nordic', { w: -0.08, s: 0.65, c: 1.05, l: 0.04, e: 0.05 }],
    ['Deep Water', { w: -0.1, s: 1.2, e: -0.25, c: 1.18 }],
    ['Rain', { w: -0.06, s: 0.7, c: 0.95, e: -0.05 }],
    ['Sleet', { w: -0.1, s: 0.5, c: 1.1 }],
    ['Seafoam', { w: -0.05, s: 1.15, t: -0.015 }],
    ['Winter Light', { w: -0.09, s: 0.85, e: 0.2, c: 0.98 }],
  ],
  'Black & white': [
    ['Silver', { s: 0, c: 1.1 }],
    ['Graphite', { s: 0, c: 1.3, b: -0.03 }],
    ['Chalk', { s: 0, c: 0.9, e: 0.25 }],
    ['Ink', { s: 0, c: 1.6, e: -0.1 }],
    ['Smoke', { s: 0, c: 0.8, l: 0.08 }],
    ['Pearl', { s: 0, c: 0.95, e: 0.15, l: 0.04 }],
    ['Newsprint', { s: 0, c: 1.2, l: 0.05, w: 0.03 }],
    ['Coal', { s: 0, c: 1.45, e: -0.3 }],
    ['High Key', { s: 0, c: 0.95, e: 0.45 }],
    ['Low Key', { s: 0, c: 1.35, e: -0.45 }],
    ['Platinum', { s: 0, c: 1.15, e: 0.1, w: -0.02 }],
    ['Gunmetal', { s: 0, c: 1.25, w: -0.04, b: -0.02 }],
    ['Studio Mono', { s: 0, c: 1.18, e: 0.05 }],
    ['Soft Mono', { s: 0, c: 0.88, l: 0.05 }],
    ['Grit', { s: 0, c: 1.55, e: 0.05 }],
    ['Silent Reel', { s: 0, c: 1.1, l: 0.06, w: 0.04 }],
  ],
  Duotone: [
    ['Midnight Teal', { d: ['#04161c', '#9fe8f2'] }],
    ['Ember Ink', { d: ['#1a0b05', '#ffcf9a'] }],
    ['Moss', { d: ['#0b150c', '#d6ecb0'] }],
    ['Rose Ash', { d: ['#1c0d10', '#f6c9cf'] }],
    ['Cyanotype', { d: ['#05213a', '#cfeaff'] }],
    ['Sepia Ink', { d: ['#1d1209', '#f3dfbf'] }],
    ['Brass', { d: ['#1a1405', '#f2e2a0'] }],
    ['Ocean Ink', { d: ['#031a2a', '#8fd3ee'] }],
    ['Forest Ink', { d: ['#07140e', '#bfe3c9'] }],
    ['Cocoa', { d: ['#1d0f08', '#e8c9a8'] }],
    ['Lemon Shade', { d: ['#1c1a05', '#fff3a6'] }],
    ['Coral Sun', { d: ['#240d0a', '#ffb59a'] }],
    ['Steel Blue', { d: ['#0b1a28', '#c5dcee'] }],
    ['Clay', { d: ['#1f0f0a', '#e6b79d'] }],
    ['Jade', { d: ['#04201a', '#a9ead6'] }],
    ['Sandstone', { d: ['#241a0f', '#f1deb6'] }],
    ['Pine', { d: ['#08160f', '#a6d4b4'] }],
    ['Copper Duo', { d: ['#210f06', '#f0b17a'] }],
    ['Frost Duo', { d: ['#071a24', '#e3f4fb'] }],
    ['Redwood', { d: ['#210a09', '#f2a79a'] }],
  ],
  Film: [
    ['Parlor', { l: 0.06, c: 0.95, w: 0.04, s: 0.9 }],
    ['Matinee', { l: 0.07, c: 1.02, w: 0.06, s: 0.85, g: [1.03, 1, 0.96] }],
    ['Drive-In', { l: 0.05, c: 1.1, w: 0.05, s: 1.05, e: -0.05 }],
    ['Newsreel', { s: 0.3, l: 0.08, c: 1.05, w: 0.05 }],
    ['Cellar Door', { l: 0.06, c: 1.12, w: -0.03, s: 0.8, g: [0.98, 1, 1.04] }],
    ['Reel Green', { l: 0.05, c: 1.05, s: 0.9, g: [0.97, 1.03, 0.98], t: -0.01 }],
    ['Candid', { l: 0.04, c: 1.03, w: 0.03, s: 1 }],
    ['Contact Sheet', { l: 0.05, c: 1.08, s: 0.7 }],
    ['Slow Shutter', { l: 0.07, c: 0.97, s: 0.95, w: 0.02, e: 0.05 }],
    ['Pocket Camera', { l: 0.06, c: 1.1, s: 1.1, w: 0.04, g: [1.02, 1, 0.97] }],
    ['Instant', { l: 0.08, c: 0.96, w: 0.07, s: 0.9, e: 0.1 }],
    ['Disposable', { l: 0.05, c: 1.12, s: 1.15, w: 0.05, b: 0.02 }],
    ['Expired', { l: 0.09, c: 0.92, s: 0.8, g: [1.04, 0.99, 0.95], w: 0.05 }],
    ['Roll 400', { l: 0.04, c: 1.06, s: 1.05 }],
    ['Cross Street', { l: 0.05, c: 1.1, s: 1.1, g: [1.04, 1, 0.94], o: [-0.01, 0.01, 0.02] }],
    ['Silver Halide', { l: 0.05, s: 0.6, c: 1.12 }],
  ],
  Cinematic: [
    ['Teal and Rust', { g: [1.07, 1, 0.93], o: [-0.02, 0.01, 0.035], c: 1.15, s: 1.05 }],
    ['Night Drive', { e: -0.25, c: 1.2, w: -0.05, s: 1.1 }],
    ['Thriller', { e: -0.3, c: 1.25, s: 0.7, w: -0.05 }],
    ['Noir Color', { e: -0.2, c: 1.3, s: 0.5 }],
    ['Overcast Drama', { c: 1.18, s: 0.75, w: -0.04, e: -0.1 }],
    ['Blockbuster', { g: [1.06, 1, 0.94], o: [-0.015, 0.005, 0.03], c: 1.2, s: 1.1 }],
    ['Smoky Room', { e: -0.2, c: 1.1, s: 0.8, w: 0.04, l: 0.04 }],
    ['Heist', { e: -0.25, c: 1.25, s: 0.6, g: [0.98, 1.02, 1.02] }],
    ['Slow Burn', { e: -0.15, c: 1.15, w: 0.08, s: 1.1 }],
    ['Monsoon', { e: -0.15, c: 1.1, w: -0.06, s: 0.9, g: [0.96, 1.03, 1.02] }],
    ['Dust Storm', { w: 0.1, s: 0.7, c: 1.12, e: -0.1 }],
    ['Last Light', { w: 0.1, e: -0.2, c: 1.2, s: 1.15 }],
    ['Iron Sky', { w: -0.07, s: 0.55, c: 1.3, e: -0.15 }],
    ['Deep Shadow', { e: -0.4, c: 1.3, s: 0.9 }],
    ['Trailer', { g: [1.05, 1, 0.95], o: [-0.01, 0.01, 0.03], e: -0.1, c: 1.22, s: 0.95 }],
    ['Verdigris', { g: [0.96, 1.04, 1], w: -0.03, c: 1.1, s: 0.85, l: 0.04 }],
  ],
  'Bright & soft': [
    ['Airy', { e: 0.3, c: 0.92, s: 0.9, l: 0.03 }],
    ['Cloud', { e: 0.35, c: 0.9, s: 0.8, l: 0.05 }],
    ['Sunroom', { e: 0.25, w: 0.04, c: 0.95, s: 1.05 }],
    ['Daylight', { e: 0.15, c: 1.05, s: 1.05 }],
    ['Linen', { e: 0.2, s: 0.7, c: 0.92, l: 0.05, w: 0.03 }],
    ['Porcelain', { e: 0.3, s: 0.6, c: 0.95, w: -0.02 }],
    ['Milk', { e: 0.35, s: 0.75, c: 0.88, l: 0.07 }],
    ['Blush', { e: 0.2, s: 0.9, c: 0.95, w: 0.04, t: 0.01 }],
    ['Gauze', { e: 0.25, c: 0.85, s: 0.85, l: 0.08 }],
    ['Petal', { e: 0.2, s: 1, c: 0.95, w: 0.03, t: 0.012 }],
    ['Cotton', { e: 0.3, s: 0.85, c: 0.9, l: 0.06, w: 0.02 }],
    ['Bright Studio', { e: 0.2, c: 1.1, s: 1.05 }],
    ['High Noon', { e: 0.25, c: 1.12, s: 1.15, w: 0.02 }],
    ['Whisper', { e: 0.15, c: 0.9, s: 0.7, l: 0.06 }],
  ],
  Vivid: [
    ['Pop', { s: 1.5, c: 1.1 }],
    ['Punch', { s: 1.4, c: 1.25 }],
    ['Candy', { s: 1.55, e: 0.1, c: 1.05 }],
    ['Tropic', { s: 1.45, w: 0.04, c: 1.1 }],
    ['Electric', { s: 1.7, c: 1.15 }],
    ['Fresh', { s: 1.25, e: 0.1, c: 1.08, w: -0.02 }],
    ['Summer', { s: 1.3, w: 0.06, e: 0.1, c: 1.08 }],
    ['Full Colour', { s: 1.9, c: 1.05 }],
    ['Jewel', { s: 1.4, c: 1.2, e: -0.05 }],
    ['Bloom', { s: 1.3, e: 0.15, c: 1 }],
    ['Sunburst', { s: 1.5, w: 0.08, c: 1.12 }],
    ['Lush', { s: 1.35, g: [0.98, 1.04, 0.98], c: 1.1 }],
  ],
  Vintage: [
    ['Faded Postcard', { l: 0.1, c: 0.9, s: 0.7, w: 0.06 }],
    ['Family Album', { l: 0.09, c: 0.95, s: 0.6, w: 0.08 }],
    ['Yearbook', { l: 0.07, c: 1, s: 0.5, w: 0.06 }],
    ['Snapshot 78', { l: 0.08, c: 0.95, s: 0.75, w: 0.05, g: [1.03, 1, 0.95] }],
    ['Seventies', { w: 0.12, s: 0.95, c: 1.05, l: 0.06 }],
    ['Eighties', { s: 1.2, c: 1.08, w: 0.04, l: 0.04, g: [1.03, 1, 1] }],
    ['Nineties', { s: 1.05, c: 1.1, l: 0.05, w: 0.02 }],
    ['Amber Print', { w: 0.1, s: 0.85, c: 1.05, l: 0.06 }],
    ['Tin Type', { s: 0, c: 1.1, w: 0.06, l: 0.08 }],
    ['Old Paper', { w: 0.1, s: 0.5, c: 0.95, l: 0.1 }],
    ['Sunfade', { w: 0.1, s: 0.8, c: 0.9, l: 0.08, e: 0.1 }],
    ['Cabinet Card', { d: ['#1c130b', '#efe0c4'], l: 0.04 }],
    ['Dime Store', { s: 0.9, c: 1.15, l: 0.06, w: 0.05 }],
    ['Lost Slide', { s: 0.85, c: 1.1, l: 0.05, w: 0.04, g: [1.05, 0.98, 0.96] }],
  ],
  Creative: [
    ['Bleach Bypass', { s: 0.55, c: 1.35, e: 0.05 }],
    ['Cross Process', { g: [1.1, 1, 0.88], o: [-0.03, 0.01, 0.05], c: 1.2, s: 1.25 }],
    ['Sunset Swap', { h: -30, s: 1.1 }],
    ['Lime Swap', { h: 40, s: 1.1 }],
    ['Teal Swap', { h: -45, s: 1.1 }],
    ['Autumn Swap', { h: 25, s: 1.05 }],
    ['Spring Swap', { h: -20, s: 1.1, e: 0.05 }],
    ['Ultra Contrast', { c: 1.8, s: 1.2 }],
    ['Dream Bleed', { e: 0.2, c: 0.8, s: 1.5, l: 0.1 }],
    ['Radiant', { h: 55, s: 1.6, c: 1.15 }],
    ['Half Light', { e: -0.35, c: 1.5, s: 1.2 }],
    ['Washed Out', { e: 0.3, c: 0.7, s: 0.4, l: 0.1 }],
    ['Underwater', { s: 0.85, c: 0.95, g: [0.5, 0.98, 1.08], o: [0, 0.06, 0.13] }],
    ['Neon Red & Blue', { c: 1.3, d: ['#0a14b4', '#ff4a5a'] }],
  ],
  'Time of day': [
    ['Sunrise', { w: 0.09, e: 0.1, s: 1.15, l: 0.03 }],
    ['Golden Hour', { w: 0.14, s: 1.2, e: 0.05, c: 1.05 }],
    ['High Sun', { e: 0.1, c: 1.15, s: 1.2 }],
    ['Overcast', { w: -0.03, s: 0.85, c: 0.95, e: 0.05 }],
    ['Blue Hour', { w: -0.12, s: 1.15, e: -0.1, c: 1.1 }],
    ['Twilight', { w: -0.06, e: -0.2, s: 1.1, c: 1.12 }],
    ['Night', { e: -0.4, c: 1.2, w: -0.08, s: 0.9 }],
    ['Candlelight', { w: 0.15, e: -0.15, s: 1.05, c: 1.1 }],
    ['Fireside', { w: 0.16, e: -0.2, c: 1.15, s: 1.1 }],
    ['Moonlit', { w: -0.1, e: -0.3, s: 0.7, c: 1.15 }],
  ],
  Everyday: [
    ['Skin Soft', { s: 0.92, c: 0.95, w: 0.03, e: 0.1, l: 0.02 }],
    ['Studio Skin', { s: 0.95, c: 1.05, w: 0.02, e: 0.12 }],
    ['Natural Glow', { w: 0.04, e: 0.12, c: 1, s: 1, l: 0.02 }],
    ['Profile Pro', { c: 1.08, s: 0.95, e: 0.08, w: 0.01 }],
    ['Appetite', { w: 0.07, s: 1.3, c: 1.12, e: 0.08 }],
    ['Fresh Plate', { w: 0.02, s: 1.25, e: 0.15, c: 1.08 }],
    ['Cafe Table', { w: 0.08, s: 0.95, l: 0.05, c: 1.05 }],
    ['Vista', { s: 1.3, c: 1.15, e: 0.05 }],
    ['Alpine', { w: -0.05, s: 1.2, c: 1.18, e: 0.05 }],
    ['Desert Road', { w: 0.1, s: 1.1, c: 1.12 }],
    ['Coastline', { w: -0.04, s: 1.3, c: 1.1, e: 0.08 }],
    ['Forest Path', { g: [0.97, 1.04, 0.97], s: 1.15, c: 1.1 }],
    ['Clean White', { e: 0.25, c: 1.05, s: 0.95 }],
    ['Catalog', { e: 0.12, c: 1.1, s: 1.05 }],
    ['Matte Product', { l: 0.05, c: 0.98, s: 0.9, e: 0.1 }],
    ['Street Gritty', { s: 0.7, c: 1.35, e: -0.05 }],
  ],
  // Only a stand-in tint, for a photo background and while thumbnails load. The filter itself is the water in underwater.ts, by the same ids.
  Underwater: [
    ['Deep Dive', { k: 0.7, s: 0.9, c: 1.12, g: [0.74, 0.95, 0.98], o: [-0.03, 0.02, 0.05] }],
    ['Reef Light', { k: 0.8, s: 0.9, c: 1.12, g: [0.7, 1, 0.95], o: [0.01, 0.03, 0.06] }],
    ['Aqua Pool', { k: 1.25, s: 0.85, g: [0.68, 0.96, 1.02], o: [0, 0.05, 0.12] }],
    ['Sunlit Pool', { k: 1.4, s: 0.9, c: 1.04, g: [0.62, 0.97, 1.05], o: [0, 0.06, 0.16] }],
    ['Bubble Burst', { k: 1.4, s: 0.9, c: 1.02, e: 0.08, g: [0.62, 0.96, 1.04], o: [0.01, 0.06, 0.16] }],
  ],
};

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Filters taken out of the picker on 27 December 2026 because they looked almost the same as one that stayed.
 * Their recipes stay above and `buildMatrix` still draws them, so saved projects that use one open the same.
 */
const RETIRED = new Set([
  // Warm
  'amber', 'terracotta', 'sunbaked', 'copper', 'marmalade', 'cider', 'biscuit', 'saffron', 'toasted', 'low-embers',
  'warm-glow',
  // Cool
  'glacier', 'harbor', 'arctic', 'mist', 'deep-water', 'seafoam',
  // Black & white
  'silver', 'graphite', 'pearl', 'newsprint', 'coal', 'platinum', 'studio-mono', 'soft-mono', 'silent-reel',
  // Duotone
  'rose-ash', 'sepia-ink', 'brass', 'ocean-ink', 'forest-ink', 'steel-blue', 'clay', 'sandstone', 'pine',
  'copper-duo', 'frost-duo', 'redwood',
  // Film
  'matinee', 'drive-in', 'cellar-door', 'candid', 'contact-sheet', 'slow-shutter', 'pocket-camera', 'disposable',
  'expired', 'roll-400', 'cross-street', 'silver-halide',
  // Cinematic
  'overcast-drama', 'blockbuster', 'heist', 'last-light', 'iron-sky', 'trailer',
  // Bright & soft
  'cloud', 'daylight', 'linen', 'milk', 'blush', 'petal', 'cotton', 'bright-studio', 'whisper',
  // Vivid
  'pop', 'punch', 'tropic', 'electric', 'fresh', 'summer', 'full-colour', 'jewel', 'bloom',
  // Vintage
  'family-album', 'yearbook', 'snapshot-78', 'nineties', 'amber-print', 'old-paper', 'dime-store', 'lost-slide',
  // Creative
  'cross-process',
  // Time of day
  'high-sun', 'overcast', 'twilight', 'candlelight',
  // Everyday
  'skin-soft', 'profile-pro', 'fresh-plate', 'cafe-table', 'alpine', 'desert-road', 'coastline', 'catalog',
  'matte-product',
]);

/** Every look ever offered, retired ones included. Only for drawing a saved project. */
const ALL_LOOKS: Look[] = [
  ...CLASSIC_LOOKS.map((l) => ({ ...l, category: 'Classic' })),
  ...(Object.entries(FAMILIES) as [Exclude<LookCategory, 'Classic'>, [string, Recipe][]][]).flatMap(([category, list]) =>
    list.map(([name, recipe]) => ({ id: slug(name), name, matrix: fromRecipe(recipe), category })),
  ),
];

/** The looks a person can choose from. */
export const LOOKS: Look[] = ALL_LOOKS.filter((l) => !RETIRED.has(l.id));

/** The looks in one family, in the order they are listed. */
export function looksIn(category: string): Look[] {
  return LOOKS.filter((l) => l.category === category);
}

/** The family a look belongs to ("Classic" for an unknown id). */
export function categoryOfLook(id: string): string {
  return ALL_LOOKS.find((l) => l.id === id)?.category ?? 'Classic';
}

/** Magenta (positive) or green (negative) tint. */
function tint(t: number): number[] {
  return [1, 0, 0, 0, t, 0, 1, 0, 0, -t, 0, 0, 1, 0, t, 0, 0, 0, 1, 0];
}

/**
 * Slider values. Exposure, brightness, contrast, saturation, warmth, tint and clarity run -100..100;
 * fade, vignette, sharpen and grain run 0..100. Vignette, sharpen, clarity and grain are drawn by the
 * canvas, not the color matrix.
 */
export type Adjustments = {
  exposure: number;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  tint: number;
  fade: number;
  vignette: number;
  sharpen: number;
  clarity: number;
  grain: number;
};

export const NO_ADJUSTMENTS: Adjustments = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  tint: 0,
  fade: 0,
  vignette: 0,
  sharpen: 0,
  clarity: 0,
  grain: 0,
};

/** Most light a full Exposure slider adds or removes, in stops. */
export const MAX_EXPOSURE_STOPS = 1.5;

/** A look blended toward the original: 100 is the whole look, 0 is none of it. */
export function lookAtStrength(matrix: number[], strength: number): number[] {
  const t = Math.min(100, Math.max(0, strength)) / 100;
  if (t === 1) return matrix;
  return matrix.map((v, i) => IDENTITY[i] + (v - IDENTITY[i]) * t);
}

/** Combine a look (at the chosen strength) with the color sliders. */
export function buildMatrix(lookId: string, adj: Adjustments, strength = 100): number[] {
  const look = ALL_LOOKS.find((l) => l.id === lookId) ?? ALL_LOOKS[0];
  return chain(
    lookAtStrength(look.matrix, strength),
    exposure((adj.exposure / 100) * MAX_EXPOSURE_STOPS),
    brightness(adj.brightness / 250),
    contrast(1 + adj.contrast / 200),
    saturate(1 + adj.saturation / 100),
    warmth(adj.warmth / 1000),
    tint(adj.tint / 2000),
    lift(adj.fade / 650),
  );
}

/** A finished style: one look plus slider settings, applied in one tap. */
export type StylePreset = { id: string; name: string; look: string; strength: number; adj: Partial<Adjustments> };

export const STYLE_PRESETS: StylePreset[] = [
  { id: 'clean-product', name: 'Clean product', look: 'clean-white', strength: 100, adj: { sharpen: 20, clarity: 15 } },
  { id: 'golden-portrait', name: 'Golden portrait', look: 'natural-glow', strength: 100, adj: { vignette: 15, clarity: -10 } },
  { id: 'moody-street', name: 'Moody street', look: 'street-gritty', strength: 100, adj: { vignette: 30, grain: 35, clarity: 25 } },
  { id: 'dreamy', name: 'Dreamy', look: 'gauze', strength: 100, adj: { clarity: -25, vignette: 10 } },
  { id: 'crisp-landscape', name: 'Crisp landscape', look: 'vista', strength: 100, adj: { clarity: 30, sharpen: 25 } },
  { id: 'film-grain', name: 'Film grain', look: 'parlor', strength: 100, adj: { grain: 45, vignette: 20 } },
  { id: 'night-out', name: 'Night out', look: 'night', strength: 100, adj: { grain: 20, vignette: 25, clarity: 15 } },
  { id: 'food-warm', name: 'Food warm', look: 'appetite', strength: 100, adj: { clarity: 20, sharpen: 15 } },
  { id: 'mono-drama', name: 'Mono drama', look: 'ink', strength: 100, adj: { clarity: 35, grain: 25, vignette: 25 } },
  { id: 'sunset-glow', name: 'Sunset glow', look: 'golden-hour', strength: 100, adj: { vignette: 20, fade: 10 } },
  { id: 'retro-print', name: 'Retro print', look: 'faded-postcard', strength: 100, adj: { grain: 30, vignette: 20 } },
  { id: 'clean-selfie', name: 'Clean selfie', look: 'studio-skin', strength: 100, adj: { sharpen: 10, clarity: -5 } },
];
