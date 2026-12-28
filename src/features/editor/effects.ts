/**
 * The filters. Each one is a row of settings for one generated shader: color grading, and effects a color matrix can't do
 * (glow, light leaks, tape, zoom blur, dots, pencil). The styles are the ones popular editors and social apps offer;
 * the names, numbers and code are our own. The Underwater filters have their own shader (underwater.ts) and are
 * reached through `effectFor` too, and so is Stained Glass (stainedGlass.ts). No Skia import here, so the numbers can be tested.
 */
import { NO_ADJUSTMENTS, buildMatrix, type Adjustments } from './looks.ts';
import { NOISE_SKSL, PHOTO_SKSL, PHOTO_UNIFORMS, photoUniforms, type Area } from './shaderParts.ts';
import { GLASS_ID, GLASS_SKSL } from './stainedGlass.ts';
import { WATER_IDS, WATER_SKSL, waterFor, waterUniforms } from './underwater.ts';

type Rgb = readonly [number, number, number];
type Settings = {
  /** Light in stops, contrast (-1..1), and color strength (1 = same, 0 = none). */
  light: number;
  contrast: number;
  color: number;
  /** Multiplies the color, then what is added in the shadows and in the highlights. */
  gain: Rgb;
  shadows: Rgb;
  highlights: Rgb;
  /** Blacks lifted to gray (0..1). */
  fade: number;
  /** Dark corners, film grain, soft glow, gritty local contrast, light leaking in, a camera flash (all 0..1). */
  vignette: number;
  grain: number;
  glow: number;
  grit: number;
  leak: number;
  flash: number;
  /** Video tape, blur rushing out from the middle, comic dots, pencil drawing (all 0..1). */
  tape: number;
  rush: number;
  dots: number;
  pencil: number;
  /** Brightness swapped for three colors, dark to light (0..1). */
  neon: number;
  dark: Rgb;
  middle: Rgb;
  pale: Rgb;
};

const PLAIN: Settings = {
  light: 0, contrast: 0, color: 1, gain: [1, 1, 1], shadows: [0, 0, 0], highlights: [0, 0, 0], fade: 0,
  vignette: 0, grain: 0, glow: 0, grit: 0, leak: 0, flash: 0, tape: 0, rush: 0, dots: 0, pencil: 0,
  neon: 0, dark: [0, 0, 0], middle: [0.5, 0.5, 0.5], pale: [1, 1, 1],
};

const EFFECTS: Record<string, Partial<Settings>> = {
  // Color
  'bright-pop': { light: 0.22, contrast: 0.55, color: 1.45, shadows: [-0.05, 0.03, 0.11], highlights: [0, 0.03, 0.04] },
  'golden-sun': { light: 0.16, contrast: 0.15, color: 1.12, gain: [1.15, 0.97, 0.76], shadows: [0.06, 0.005, -0.02], highlights: [0.05, 0, -0.05], glow: 0.18 },
  'clean-air': { light: 0.28, contrast: -0.3, color: 0.72, gain: [0.98, 1.01, 1.06], fade: 0.08, highlights: [0.02, 0.03, 0.05] },
  'big-screen': { light: -0.08, contrast: 0.55, color: 1.15, shadows: [-0.12, 0.1, 0.17], highlights: [0.2, 0.03, -0.2], vignette: 0.45 },
  'dark-moss': { light: -0.42, contrast: 0.2, color: 0.5, gain: [0.98, 1.03, 0.86], shadows: [0.01, 0.045, 0.01], fade: 0.06, vignette: 0.45 },
  'blue-chill': { light: -0.15, contrast: 0.28, color: 0.62, gain: [0.72, 0.93, 1.24], shadows: [-0.03, 0.01, 0.1], vignette: 0.25 },
  // Black & white
  'black-white': { color: 0, contrast: 0.22, light: 0.08 },
  'midnight-noir': { color: 0, contrast: 1, light: -0.3, grit: 0.35, grain: 0.75, vignette: 0.8 },
  // Film
  'old-photo': { light: 0.1, contrast: -0.3, color: 0.55, gain: [1.08, 0.99, 0.8], shadows: [0.09, 0.045, 0.04], fade: 0.15, grain: 0.5, vignette: 0.35 },
  'light-leak': { contrast: 0.1, color: 1.08, gain: [1.05, 0.98, 0.93], fade: 0.06, leak: 1, grain: 0.35 },
  // Effects
  'dream-glow': { light: 0.12, color: 1.08, contrast: -0.08, gain: [1.05, 0.98, 1.03], glow: 1 },
  drama: { contrast: 0.3, color: 1.05, grit: 1, vignette: 0.45 },
  'party-flash': { contrast: 0.4, color: 1.15, gain: [1, 1.03, 0.97], shadows: [-0.02, 0.03, 0.05], flash: 1, grain: 0.55 },
  'tape-88': { contrast: -0.12, color: 1.3, gain: [1.04, 0.96, 1.06], fade: 0.07, tape: 1 },
  'zoom-rush': { contrast: 0.2, color: 1.2, rush: 1 },
  'neon-night': { contrast: 0.4, neon: 0.92, dark: [0.01, 0.04, 0.26], middle: [0.96, 0.08, 0.56], pale: [0.42, 0.98, 1] },
  'comic-dots': { dots: 1 },
  'pencil-sketch': { pencil: 1 },
};

/** The ids of the filters this file draws (the Underwater ones are WATER_IDS). */
export const EFFECT_IDS = Object.keys(EFFECTS);

/** A filter drawn by a shader. `matrix` holds the person's own adjustments. */
export type Effect = { id: string; strength: number; matrix: number[] };

/** What a filter draws at a strength (0..100), or null when a color matrix is all there is to it (Original, old filters). */
export function effectFor(lookId: string, strength = 100, adj: Adjustments = NO_ADJUSTMENTS): Effect | null {
  const s = Math.min(100, Math.max(0, strength)) / 100;
  if (lookId === GLASS_ID || Object.hasOwn(EFFECTS, lookId)) return s > 0 ? { id: lookId, strength: s, matrix: buildMatrix('original', adj) } : null;
  return waterFor(lookId, strength, adj);
}

export const isWater = (e: Effect): boolean => WATER_IDS.includes(e.id);

/** The shader's inputs for a photo box, by name. Lengths are relative to the box, so preview and export match. */
export function effectUniforms(e: Effect, box: Area): Record<string, number | number[]> {
  if (isWater(e)) return waterUniforms(e, box);
  if (e.id === GLASS_ID) return { ...photoUniforms(e.matrix, box), strength: e.strength };
  const s: Settings = { ...PLAIN, ...EFFECTS[e.id] };
  const plain = Object.fromEntries((Object.keys(PLAIN) as (keyof Settings)[]).map((k) => [k, typeof s[k] === 'number' ? s[k] : [...(s[k] as Rgb)]]));
  return { ...photoUniforms(e.matrix, box), ...plain, strength: e.strength } as Record<string, number | number[]>;
}

const sources = new Map<string, string>();

/**
 * The shader for one filter: the shared one without the parts the filter doesn't use. The whole shader takes a graphics
 * chip far longer to prepare (on Windows above all) than the few lines a filter needs.
 */
export function effectSource(e: Effect): string {
  if (e.id === GLASS_ID) return GLASS_SKSL;
  let made = sources.get(e.id);
  if (!made) {
    const inputs = effectUniforms(e, { x: 0, y: 0, w: 1, h: 1 });
    made = (isWater(e) ? WATER_SKSL : EFFECT_SKSL).replace(/\n  if \((\w+) > 0\.0\) \{\n[\s\S]*?\n  \}(?=\n)/g, (part, name) => (inputs[name] === 0 ? '' : part));
    sources.set(e.id, made);
  }
  return made;
}

/** Draws the photo (`image`, in the same coordinates as the box) with the effect. Lengths are in short sides. */
export const EFFECT_SKSL = `${PHOTO_UNIFORMS}
uniform float light;
uniform float contrast;
uniform float color;
uniform float3 gain;
uniform float3 shadows;
uniform float3 highlights;
uniform float fade;
uniform float vignette;
uniform float grain;
uniform float glow;
uniform float grit;
uniform float leak;
uniform float flash;
uniform float tape;
uniform float rush;
uniform float dots;
uniform float pencil;
uniform float neon;
uniform float3 dark;
uniform float3 middle;
uniform float3 pale;
uniform float strength;
${NOISE_SKSL}${PHOTO_SKSL}
float3 seenAt(float2 at) { float4 c = photo(at); return c.rgb / max(c.a, 0.001); }
float bright(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }

// Average of a disc around a spot. With glowing set, only what is bright counts.
float3 around(float2 at, float2 r, float turn, float glowing) {
  float3 s = float3(0);
  for (int i = 0; i < 24; i++) {
    float t = float(i) * 2.39996 + turn;
    float3 c = seenAt(at + float2(cos(t), sin(t)) * r * sqrt((float(i) + 0.5) / 24.0));
    s += c * mix(1.0, smoothstep(0.35, 0.95, bright(c)), glowing);
  }
  return s / 24.0;
}

// How much brightness changes around a spot: outlines.
float outline(float2 at, float2 r) {
  float a = bright(seenAt(at + float2(-r.x, -r.y))); float b = bright(seenAt(at + float2(0.0, -r.y))); float c = bright(seenAt(at + float2(r.x, -r.y)));
  float d = bright(seenAt(at + float2(-r.x, 0.0))); float e = bright(seenAt(at + float2(r.x, 0.0)));
  float f = bright(seenAt(at + float2(-r.x, r.y))); float g = bright(seenAt(at + float2(0.0, r.y))); float h = bright(seenAt(at + float2(r.x, r.y)));
  return length(float2(c + 2.0 * e + h - a - 2.0 * d - f, f + 2.0 * g + h - a - 2.0 * b - c));
}

half4 main(float2 p) {
  float unit = min(size.x, size.y);
  float2 uv = (p - origin) / size;
  float2 q = (p - origin) / unit;
  float2 wide = size / unit;
  float2 off = uv - 0.5;
  float speck = hash1(floor(q * 1100.0) + 2.7);

  float4 here = photo(uv);
  float3 plain = here.rgb / max(here.a, 0.001);
  float alpha = here.a;
  float3 c = plain;

  if (rush > 0.0) {
    // Sharp in the middle, streaking outward toward the edges.
    float far = smoothstep(0.10, 0.62, length(off)) * 0.34 * rush * strength;
    float4 s = float4(0);
    for (int i = 0; i < 28; i++) s += photo(0.5 + off * (1.0 - far * (float(i) + speck) / 28.0));
    s /= 28.0;
    c = s.rgb / max(s.a, 0.001);
    alpha = s.a;
  }
  if (tape > 0.0) {
    // Lines shift sideways, color smears past the shapes, and a band of static rolls through.
    float row = floor(q.y * 260.0);
    float band = smoothstep(0.035, 0.0, abs(uv.y - 0.80)) + 0.5 * smoothstep(0.012, 0.0, abs(uv.y - 0.24));
    float slip = ((hash1(float2(row, 3.0)) - 0.5) * 0.005 + (noise(float2(row * 0.09, 8.0)) - 0.5) * 0.007 + band * (hash1(float2(row, 9.0)) - 0.35) * 0.06) * tape * strength;
    float2 at = uv + float2(slip, 0.0) / wide;
    float3 a = seenAt(at + float2(0.010, 0.0) / wide); float3 b = seenAt(at); float3 d = seenAt(at - float2(0.010, 0.0) / wide);
    float3 smear = (a + b + d + seenAt(at - float2(0.020, 0.0) / wide) + seenAt(at - float2(0.030, 0.0) / wide)) / 5.0;
    float y = bright(float3(a.r, b.g, d.b));
    c = y + (smear - bright(smear)) * 1.25 + (float3(a.r, b.g, d.b) - y) * 0.55;
    c = mix(c, float3(0.86), band * step(0.62, hash1(float2(floor(q.x * 150.0), row))) * 0.6);
  }
  if (grit > 0.0) {
    float3 near = around(uv, 0.012 / wide, 0.0, 0.0);
    float3 broad = around(uv, 0.11 / wide, speck * 6.283, 0.0);
    c += (c - near) * 1.0 * grit + (bright(c) - bright(broad)) * 0.5 * grit;
    c = max(c, 0.0);
  }
  if (glow > 0.0) {
    float3 halo = around(uv, 0.085 / wide, speck * 6.283, 1.0);
    float3 mist = around(uv, 0.020 / wide, speck * 6.283, 0.0);
    c = mix(c, mist, 0.42 * glow);
    c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - clamp(halo * 0.85 * glow, 0.0, 1.0));
  }
  if (flash > 0.0) {
    float lamp = exp(-dot((uv - float2(0.5, 0.46)) * float2(1.0, 0.9), (uv - float2(0.5, 0.46)) * float2(1.0, 0.9)) * 7.5);
    c *= mix(1.0, 0.26 + 0.94 * lamp, flash);
  }

  // Color: light, strength, tone curve, then a tint for the shadows and one for the highlights.
  c = max(c, 0.0) * exp2(light) * gain;
  float y = bright(c);
  c = max(mix(float3(y), c, color), 0.0);
  float3 k = clamp(c, 0.0, 1.0);
  float3 steep = k * k * (3.0 - 2.0 * k);
  c = contrast >= 0.0 ? mix(c, mix(steep, steep * steep * (3.0 - 2.0 * steep), 0.5 * contrast), contrast) : mix(c, 0.5 + (c - 0.5) * 0.55, -contrast);
  y = clamp(bright(c), 0.0, 1.0);
  c += shadows * (1.0 - y) * (1.0 - y) + highlights * y * y;
  c = clamp(fade + c * (1.0 - fade), 0.0, 1.0);

  if (neon > 0.0) {
    float t = clamp(bright(c), 0.0, 1.0);
    c = mix(c, t < 0.5 ? mix(dark, middle, smoothstep(0.0, 1.0, t * 2.0)) : mix(middle, pale, smoothstep(0.0, 1.0, t * 2.0 - 1.0)), neon);
  }
  if (dots > 0.0) {
    // Flat bright inks, printed as slanted dots that grow with the shade, under black outlines.
    const float cells = 88.0;
    float2x2 slant = float2x2(0.8660, 0.5, -0.5, 0.8660);
    float2 g = slant * (q * cells);
    float2 mid = (floor(g) + 0.5) * slant / cells;
    float3 s = pow(around(mid / wide, 0.007 / wide, 0.0, 0.0), float3(0.78));
    float shade = bright(s);
    // Flat steps of light, with the hue kept.
    float3 ink = clamp(floor(shade * 4.0 + 0.5) / 4.0 + (s - shade) * 2.2, 0.0, 1.0);
    float dot_ = 1.0 - smoothstep(-0.07, 0.07, length(fract(g) - 0.5) - 0.70 * sqrt(clamp(1.02 - shade, 0.0, 1.0)));
    float3 paper = mix(float3(1.0, 0.97, 0.88), ink, 0.38);
    float3 made = mix(paper, ink * 0.82, dot_);
    made = mix(made, float3(0.05, 0.04, 0.08), smoothstep(0.75, 1.35, outline(uv, 0.0045 / wide)));
    made = mix(made, float3(0.05, 0.04, 0.08), smoothstep(0.10, 0.04, bright(plain)));
    c = mix(c, made, dots);
  }
  if (pencil > 0.0) {
    // Outlines, and strokes laid across each other where the photo is darker, on rough paper.
    float shade = bright(around(uv, 0.004 / wide, 0.0, 0.0));
    float wobble = (noise(q * 26.0) - 0.5) * 0.010;
    float tooth = 0.72 + 0.56 * noise(q * 420.0);
    float s1 = abs(fract((q.x + q.y + wobble) * 78.0) - 0.5) * 2.0;
    float s2 = abs(fract((q.x - q.y * 0.8 + wobble) * 84.0) - 0.5) * 2.0;
    float s3 = abs(fract((q.x * 0.25 + q.y + wobble) * 92.0) - 0.5) * 2.0;
    float lead = smoothstep(0.35, 0.95, s1) * smoothstep(0.58, 0.34, shade) * 0.38
               + smoothstep(0.35, 0.95, s2) * smoothstep(0.38, 0.18, shade) * 0.44
               + smoothstep(0.35, 0.95, s3) * smoothstep(0.25, 0.08, shade) * 0.55
               + smoothstep(0.20, 0.0, shade) * 0.25;
    lead += smoothstep(0.07, 0.72, outline(uv, 0.0024 / wide)) * 0.95;
    float3 sheet = float3(0.965, 0.950, 0.915) * (0.985 + 0.03 * noise(q * 300.0));
    c = mix(c, mix(sheet, float3(0.13, 0.13, 0.16), clamp(lead * tooth, 0.0, 0.95)), pencil);
  }
  if (leak > 0.0) {
    // Warm light spilling in from the right edge and one corner.
    float edge = q.x / wide.x + 0.22 * (fbm(float2(uv.y * 2.3, 4.0)) - 0.5);
    float spill = smoothstep(0.50, 1.06, edge) * (0.62 + 0.6 * fbm(float2(uv.y * 3.1, 11.0)));
    float corner = exp(-dot(uv - float2(0.02, 0.98), uv - float2(0.02, 0.98)) * 7.0) * 0.6;
    float3 burn = float3(1.0, 0.34, 0.07) * spill + float3(1.0, 0.80, 0.34) * pow(spill, 3.0) * 0.9 + float3(0.95, 0.16, 0.30) * corner;
    c = 1.0 - (1.0 - c) * (1.0 - clamp(burn * leak, 0.0, 1.0));
  }

  if (tape > 0.0) c *= 1.0 - 0.16 * tape * step(0.5, fract(q.y * 130.0)) + 0.04;
  c *= 1.0 - vignette * smoothstep(0.32, 0.86, length(off * float2(1.08, 1.0))) * 0.85;
  y = bright(c);
  c += (speck + hash1(floor(q * 620.0) + 9.1) - 1.0) * max(grain, 0.5 * tape) * 0.15 * (1.0 - 0.55 * y);

  c = mix(plain, clamp(c, 0.0, 1.0), strength);
  return half4(float4(c * alpha, alpha));
}`;
