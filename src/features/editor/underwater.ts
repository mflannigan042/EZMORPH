/**
 * The Underwater filters: the photo seen through real-looking water. One generated shader reads the photo and bends it,
 * blurs what is far from the middle, folds sunlight onto it, takes the red out with distance, and adds light shafts,
 * the surface seen from below and bubbles that act as small lenses. There are no picture files. The filter's color
 * matrix in looks.ts is only used where the photo is drawn without water (a photo background). No Skia import here,
 * so the numbers can be tested.
 */
import { NO_ADJUSTMENTS, buildMatrix, type Adjustments } from './looks.ts';

/** `matrix` holds the person's own adjustments; the water makes its own tint. */
export type Water = { id: string; strength: number; matrix: number[] };

type Rgb = readonly [number, number, number];
type Recipe = {
  /** Color of the water near the surface and far down, as light (not screen values). */
  shallow: Rgb;
  deep: Rgb;
  /** How much water the light crosses (1 = a few metres), and how cloudy it is. */
  depth: number;
  murk: number;
  /** Overall sunlight, and how strongly ripples focus it (0..1). */
  light: number;
  ripples: number;
  /** How many ripples fit across the short side. */
  scale: number;
  /** Shafts of light from above (0..1), and where the sun is (0..1 across). */
  shafts: number;
  sun: number;
  /** How far down the surface reaches, in short sides (0 = out of view). */
  surface: number;
  /** How many small bubbles, and how many big ones. Above 1 fills most of the picture outside the middle. */
  bubbles: number;
  big: number;
  /** How much skin and other warm colors near the middle keep their red (0..1). */
  warm: number;
};

const WATER: Record<string, Recipe> = {
  'deep-dive': { shallow: [0.012, 0.21, 0.3], deep: [0.001, 0.03, 0.075], depth: 1.25, murk: 1.25, light: 0.92, ripples: 0.45, scale: 4.2, shafts: 1.25, sun: 0.6, surface: 0, bubbles: 0.55, big: 0.15, warm: 0.45 },
  'reef-light': { shallow: [0.02, 0.36, 0.34], deep: [0.003, 0.085, 0.11], depth: 0.95, murk: 0.9, light: 1, ripples: 1, scale: 4.6, shafts: 0.8, sun: 0.56, surface: 0.085, bubbles: 0.7, big: 0.6, warm: 0.5 },
  'bubble-burst': { shallow: [0.035, 0.42, 0.62], deep: [0.008, 0.18, 0.36], depth: 0.65, murk: 0.75, light: 1.15, ripples: 0.45, scale: 4, shafts: 0.5, sun: 0.45, surface: 0.07, bubbles: 5, big: 6, warm: 0.7 },
};

/** The ids of the filters that draw water. */
export const WATER_IDS = Object.keys(WATER);

/** The water a filter draws at a strength (0..100), or null for filters without any. */
export function waterFor(lookId: string, strength = 100, adj: Adjustments = NO_ADJUSTMENTS): Water | null {
  const s = Math.min(100, Math.max(0, strength)) / 100;
  return Object.hasOwn(WATER, lookId) && s > 0 ? { id: lookId, strength: s, matrix: buildMatrix('original', adj) } : null;
}

type Area = { x: number; y: number; w: number; h: number };

/** The shader's inputs for a photo box, by name. Sizes are relative to the box, so preview and export match. */
export function waterUniforms(water: Water, box: Area) {
  const r = WATER[water.id];
  // Red, green and blue rows of the 4x5 color matrix. The photo's own alpha is kept, so that column is left out.
  const row = (i: number) => [0, 1, 2, 4].map((c) => water.matrix[i * 5 + c]);
  return {
    origin: [box.x, box.y],
    size: [box.w, box.h],
    toRed: row(0),
    toGreen: row(1),
    toBlue: row(2),
    shallow: [...r.shallow],
    deep: [...r.deep],
    depth: r.depth,
    murk: r.murk,
    light: r.light,
    ripples: r.ripples,
    scale: r.scale,
    shafts: r.shafts,
    sun: r.sun,
    surface: r.surface,
    bubbles: r.bubbles,
    big: r.big,
    warm: r.warm,
    strength: water.strength,
  };
}

/** The same inputs as one flat list, in the order the shader declares them. */
export const waterUniformList = (water: Water, box: Area): number[] => Object.values(waterUniforms(water, box)).flat();

/** Draws the photo (`image`, in the same coordinates as the box) with the water in it. Lengths are in short sides. */
export const WATER_SKSL = `
uniform shader image;
uniform float2 origin;
uniform float2 size;
uniform float4 toRed;
uniform float4 toGreen;
uniform float4 toBlue;
uniform float3 shallow;
uniform float3 deep;
uniform float depth;
uniform float murk;
uniform float light;
uniform float ripples;
uniform float scale;
uniform float shafts;
uniform float sun;
uniform float surface;
uniform float bubbles;
uniform float big;
uniform float warm;
uniform float strength;

const float SEED = 2.7;

float hash1(float2 q) {
  float3 a = fract(q.xyx * 0.1031);
  a += dot(a, a.yzx + 33.33);
  return fract((a.x + a.y) * a.z);
}
float2 hash2(float2 q) {
  float3 a = fract(q.xyx * float3(0.1031, 0.1030, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.xx + a.yz) * a.zy);
}
float noise(float2 q) {
  float2 i = floor(q);
  float2 f = fract(q);
  float2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash1(i), hash1(i + float2(1, 0)), u.x),
             mix(hash1(i + float2(0, 1)), hash1(i + float2(1, 1)), u.x), u.y);
}
float fbm(float2 q) { return 0.55 * noise(q) + 0.28 * noise(q * 2.03 + 17.1) + 0.17 * noise(q * 4.1 + 5.3); }

// Height of the water surface. Where it curves, it gathers sunlight into bright folds.
float wave(float2 q) { return noise(q) + 0.42 * noise(float2(q.x * 1.9 + q.y * 0.6, q.y * 1.9 - q.x * 0.5) + 9.7); }
float gather(float2 q, float k) {
  const float e = 0.09;
  float c = 2.0 * wave(q);
  float xx = (wave(q + float2(e, 0)) + wave(q - float2(e, 0)) - c) / (e * e);
  float yy = (wave(q + float2(0, e)) + wave(q - float2(0, e)) - c) / (e * e);
  float xy = (wave(q + float2(e, e)) + wave(q - float2(e, e)) - wave(q + float2(e, -e)) - wave(q + float2(-e, e))) / (4.0 * e * e);
  float det = (1.0 + k * xx) * (1.0 + k * yy) - k * k * xy * xy;
  return min(1.0 / (abs(det) + 0.13), 6.0);
}

// The photo with the person's adjustments. Color is premultiplied, so see-through edges blur cleanly.
float4 photo(float2 at) {
  float4 c = float4(image.eval(origin + clamp(at, float2(0.002), float2(0.998)) * size));
  float4 rgb1 = float4(c.rgb / max(c.a, 0.001), 1.0);
  return float4(clamp(float3(dot(toRed, rgb1), dot(toGreen, rgb1), dot(toBlue, rgb1)), 0.0, 1.0) * c.a, c.a);
}
float4 soft(float2 at, float2 r) {
  float4 s = photo(at) * 2.0;
  for (int i = 0; i < 12; i++) {
    float t = float(i) * 2.39996;
    s += photo(at + float2(cos(t), sin(t)) * r * sqrt((float(i) + 0.5) / 12.0));
  }
  return s / 14.0;
}
float3 toLight(float4 c) { return pow(max(c.rgb / max(c.a, 0.001), 0.0), float3(2.1)); }

// One bubble at most in each cell. They gather in drifts and keep off the middle, where people usually are.
// xy: how far the picture behind it moves, z: light on it, w: how much it covers.
float4 bubble(float2 q0, float shift, float cells, float share, float seed, float lo, float hi, float fuzz) {
  float2 q = (q0 + shift) * cells;
  float2 i = floor(q);
  float2 h = hash2(i + seed);
  float2 k = hash2(i + seed + 57.0);
  float2 spot = (i + 0.5) / cells - shift;
  float2 wide = size / min(size.x, size.y);
  float drift = smoothstep(0.45, 0.72, fbm(float2(spot.x * 3.4, spot.y * 1.3) + seed * 0.37));
  float clear = smoothstep(0.34, 0.60, length((spot / wide - 0.5) * float2(1.15, 1.0) * mix(float2(1), wide, 0.35)));
  if (h.x > share * (0.12 + drift) * clear) return float4(0);
  float r = mix(lo, hi, k.x * k.x * k.x);
  float2 c = float2(r) + (1.0 - 2.0 * r) * float2(h.y, k.y);
  float2 d = (fract(q) - c) / r;
  float turn = atan(d.y, d.x + 0.0001);
  float t = length(d) * (1.0 + 0.05 * sin(turn * 2.0 + h.y * 9.0) + 0.025 * sin(turn * 3.0 + k.y * 7.0));
  if (t > 1.0) return float4(0);
  float inside = 1.0 - smoothstep(1.0 - fuzz, 1.0, t);
  float rim = pow(1.0 - sqrt(max(0.0, 1.0 - t * t)), 2.2);
  float top = smoothstep(0.5, -0.95, d.y);
  float2 l = (d - float2(-0.30, -0.50)) * float2(1.0, 1.9);
  float2 m = d - float2(0.34, 0.52);
  float shine = rim * (0.18 + 0.95 * top) + exp(-dot(l, l) * 26.0) * 1.3 + exp(-dot(m, m) * 16.0) * 0.35;
  return float4(-d * r / cells * 1.55 * (1.0 - 0.35 * t), shine * inside, inside);
}

half4 main(float2 p) {
  float unit = min(size.x, size.y);
  float2 uv = (p - origin) / size;
  float2 q = (p - origin) / unit;
  float2 wide = size / unit;
  // How far behind the subject this spot is likely to be.
  float away = smoothstep(0.16, 0.72, length((uv - 0.5) * float2(1.0, 1.05)));

  // 1. Water bends the view, a little in the middle and more at the edges. Bubbles are small lenses.
  float2 bend = float2(fbm(q * 4.2 + 3.0) - 0.5, fbm(q * 4.2 + 41.0) - 0.5) * 0.014 * (0.30 + 1.5 * away)
              + float2(noise(q * 15.0) - 0.5, noise(q * 15.0 + 8.0) - 0.5) * 0.0032 * (0.3 + away);
  float4 b = float4(0);
  if (bubbles > 0.0) {
    b = bubble(q, 0.0, 64.0, 0.55 * bubbles, 3.0, 0.14, 0.42, 0.30);
    float4 n = bubble(q, 0.37, 31.0, 0.42 * bubbles, 19.0, 0.10, 0.42, 0.16);
    if (n.w > 0.0) b = n;
    n = bubble(q, 0.71, 13.0, 0.30 * bubbles, 43.0, 0.12, 0.40, 0.07);
    if (n.w > 0.0) b = n;
  }
  if (big > 0.0) {
    float4 n = bubble(q, 0.19, 5.6, 0.26 * big, 71.0, 0.16, 0.36, 0.035);
    if (n.w > 0.0) b = n;
    if (big > 1.0) {
      // A crowd: more middle-sized ones, and a few close to the camera.
      n = bubble(q, 0.53, 21.0, 0.09 * big, 101.0, 0.16, 0.44, 0.10);
      if (n.w > 0.0) b = n;
      n = bubble(q, 0.83, 9.0, 0.09 * big, 131.0, 0.14, 0.42, 0.05);
      if (n.w > 0.0) b = n;
      n = bubble(q, 0.41, 3.7, 0.08 * big, 163.0, 0.18, 0.34, 0.03);
      if (n.w > 0.0) b = n;
    }
  }
  float2 at = uv + (bend + b.xy * b.w * 2.4) / wide * strength;

  // 2. Far things blur, and the colors bend by slightly different amounts.
  float4 seen = soft(at, (0.0009 + 0.0095 * away * away) * strength / wide);
  float3 plain = seen.rgb / max(seen.a, 0.001);
  float2 split = (uv - 0.5) * 0.0035 * away * strength;
  float4 warmSide = photo(at + split);
  float4 coolSide = photo(at - split);
  float3 fringed = plain;
  fringed.r = mix(plain.r, warmSide.r / max(warmSide.a, 0.001), 0.35 * warmSide.a);
  fringed.b = mix(plain.b, coolSide.b / max(coolSide.a, 0.001), 0.35 * coolSide.a);
  float3 c = pow(max(fringed, 0.0), float3(2.1));
  float lum = dot(c, float3(0.2126, 0.7152, 0.0722));
  // Skin and other warm colors, near the middle.
  float skin = warm * smoothstep(0.08, 0.45, (c.r - 0.5 * (c.g + c.b)) / (lum + 0.05)) * (1.0 - 0.65 * away);

  // 3. Sunlight, gathered into folds that land on the scene. Bright surfaces catch it; the shade under things doesn't.
  float2 cq = q * float2(scale, scale * 1.33) + float2(0.9 * q.y, 0.0) + 0.5 * float2(fbm(q * 2.0), fbm(q * 2.0 + 9.0)) + SEED;
  float net = 0.62 * max(gather(cq, 0.20) - 0.35, 0.0) + 0.36 * max(gather(cq * 1.5 + 21.0, 0.17) - 0.35, 0.0);
  float3 lit = float3(1.0, 1.0, 0.93) * (0.52 + 0.20 * (1.0 - min(ripples, 1.0)) + 0.74 * ripples * mix(0.42, 0.9, away) * net);
  c *= mix(float3(0.62), lit, 0.20 + 0.80 * smoothstep(0.015, 0.42, lum)) * mix(1.0, 0.62, smoothstep(0.05, 1.0, uv.y)) * light;

  // 4. Water takes red first, then green, more with distance and depth, and glows with its own color in between.
  float path = depth * (0.62 + 2.1 * away + 0.75 * uv.y);
  c *= exp(-float3(0.62 * (1.0 - 0.95 * skin), 0.115 + 0.12 * skin, 0.075 + 0.10 * skin) * path) * 1.12;
  float3 body = mix(shallow, deep, smoothstep(-0.05, 0.95, uv.y + 0.25 * away - 0.10 + 0.15 * (fbm(q * 1.6 + 60.0) - 0.5)));
  float cloud = clamp(1.0 - exp(-0.36 * murk * (0.62 + 2.1 * away + 0.75 * uv.y) * (0.13 + 1.35 * away)), 0.0, 0.93);
  c = mix(c, body, cloud);

  // 5. Shafts of light from the surface, and the glow of the sun.
  float2 v = q - float2(sun * wide.x, -0.55);
  float ang = atan(v.x, v.y);
  float shaft = pow(smoothstep(0.36, 0.80, 0.45 * noise(float2(ang * 19.0, 1.0 + SEED)) + 0.35 * noise(float2(ang * 47.0, 7.0 + uv.y * 0.8))
              + 0.20 * noise(float2(ang * 95.0, 3.0 + uv.y * 1.5))), 1.5);
  float2 g = q - float2(sun * wide.x, 0.0);
  c += (float3(0.05) + shallow * 1.7) * shaft * exp(-uv.y * 2.7) * smoothstep(0.75, 0.05, abs(ang)) * 0.62 * shafts * (0.45 + 0.55 * away);
  c += (float3(0.12) + shallow * 1.9) * exp(-dot(g * float2(1.0, 1.5), g * float2(1.0, 1.5)) * 9.0) * 0.24 * min(shafts + 0.3, 1.0);

  // 6. The surface from below: a warped mirror, broken by sky.
  float up = -1.0;
  if (surface > 0.0) {
    float line = surface * (1.0 + 0.7 * (fbm(float2(q.x * 2.1, SEED)) - 0.5) + 0.1 * (noise(float2(q.x * 13.0, 4.0)) - 0.5));
    up = line - q.y;
    if (up > -0.02) {
      float dist = clamp(up / line, 0.0, 1.0);
      float2 w = float2((q.x - sun * wide.x) * (5.5 - 2.6 * dist), 2.6 / (1.25 - dist) + SEED);
      float swell = wave(w * 1.5) * 0.72 - 0.51;
      float chop = fbm(w * float2(4.2, 5.0) + 31.0) - 0.5;
      float tilt = (wave(w * 1.5 + float2(0.0, 0.14)) - wave(w * 1.5 - float2(0.0, 0.14))) * 1.6 + chop * 0.55;
      float2 back = float2(q.x + swell * 0.10 + chop * 0.04, line + up * 1.9 + tilt * 0.05 + 0.02) / wide;
      float3 m = mix(toLight(soft(back, 0.012 / wide)) * exp(-float3(1.9, 0.30, 0.17) * 1.4), shallow, 0.45) + shallow * 0.3;
      float near = 0.20 * exp(-dot(g, g) * 4.0);
      m = mix(m, float3(0.14) + shallow * 1.6, smoothstep(0.10, 0.42, tilt + near) * 0.75);
      m += float3(1.0, 1.05, 1.0) * pow(smoothstep(0.26, 0.62, tilt + near), 2.0) * 0.95;
      // It fades into the water instead of ending in a hard band.
      c = mix(c, m, smoothstep(-0.012, 0.030, up));
      c += float3(0.55, 0.75, 0.75) * exp(-abs(up) * 260.0) * smoothstep(0.35, 0.75, noise(float2(q.x * 7.0, 2.0))) * 0.55;
    }
  }

  // 7. Light on the bubbles, and specks drifting out of focus.
  c = mix(c, c * 0.93 + body * 0.05, b.w * 0.6) + float3(0.80, 0.98, 1.0) * b.z * mix(1.05, 0.55, uv.y);
  float2 si = floor(q * 19.0);
  float2 sh = hash2(si + 5.0);
  if (sh.x > 0.74) c += float3(0.5, 0.8, 0.8) * smoothstep(0.09 + 0.10 * sh.y, 0.0, length(fract(q * 19.0) - 0.25 - 0.5 * hash2(si + 77.0))) * 0.075 * (0.4 + away);

  // 8. The camera: soft highlights, darker corners, fine grain.
  c *= 1.0 - 0.42 * min(depth, 1.0) * smoothstep(0.45, 1.05, length((uv - 0.5) * float2(1.25, 1.15)));
  c = (c * (1.0 + c * 0.10)) / (1.0 + c * 0.62) * 1.34;
  c = pow(max(c, 0.0), float3(1.0 / 2.1));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.45) + (hash1(floor(q * 1100.0) + SEED) - 0.5) * 0.022;
  c = mix(plain, clamp(c, 0.0, 1.0), strength);
  // A see-through photo stays see-through.
  return half4(float4(c * seen.a, seen.a));
}`;
