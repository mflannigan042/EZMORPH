/**
 * The water drawn over the photo by the Underwater filters: darker water toward the edges, light rippling in from the
 * surface, and bubbles. The filter's color matrix (looks.ts) does the tint. All of it is generated, so there are no
 * picture files. No Skia import here, so the numbers can be tested.
 */

export type Water = { id: string; strength: number };

type Rgb = readonly [number, number, number];
type Recipe = {
  /** Color of the water at the edges, and how thick it gets there (0..1). */
  deep: Rgb;
  haze: number;
  /** Web of sunlight (0..1) and how many ripples fit across the short side. */
  ripples: number;
  scale: number;
  /** Bright broken surface along the top (0..1). */
  surface: number;
  /** A glow of light: how strong, and where (0..1 across and down). */
  glow: number;
  glowAt: readonly [number, number];
  /** How many bubbles (0..1), and how many of those are big ones (0..1). */
  bubbles: number;
  big: number;
};

const WATER: Record<string, Recipe> = {
  'deep-dive': { deep: [0.01, 0.17, 0.23], haze: 0.85, ripples: 0, scale: 5, surface: 0.55, glow: 0.6, glowAt: [0.62, 0.02], bubbles: 0.55, big: 0 },
  'reef-light': { deep: [0.02, 0.36, 0.34], haze: 0.6, ripples: 0.55, scale: 6, surface: 0.4, glow: 0.15, glowAt: [0.5, 0], bubbles: 0.35, big: 0.15 },
  'aqua-pool': { deep: [0.02, 0.5, 0.6], haze: 0.62, ripples: 0.22, scale: 4, surface: 0.4, glow: 0.45, glowAt: [0.45, 0], bubbles: 0, big: 0 },
  'sunlit-pool': { deep: [0.03, 0.55, 0.74], haze: 0.62, ripples: 0.6, scale: 5, surface: 0.35, glow: 0.2, glowAt: [0.5, 0], bubbles: 0, big: 0 },
  'bubble-burst': { deep: [0.03, 0.55, 0.72], haze: 0.62, ripples: 0.15, scale: 5, surface: 0.6, glow: 0.2, glowAt: [0.45, 0.1], bubbles: 1, big: 0.8 },
};

/** The ids of the filters that draw water. */
export const WATER_IDS = Object.keys(WATER);

/** The water a filter draws at a strength (0..100), or null for filters without any. */
export function waterFor(lookId: string, strength = 100): Water | null {
  const s = Math.min(100, Math.max(0, strength)) / 100;
  return Object.hasOwn(WATER, lookId) && s > 0 ? { id: lookId, strength: s } : null;
}

/** The shader's inputs for a photo box, by name. Sizes are relative to the box, so preview and export match. */
export function waterUniforms(water: Water, box: { x: number; y: number; w: number; h: number }) {
  const r = WATER[water.id];
  return {
    origin: [box.x, box.y],
    size: [box.w, box.h],
    deep: [...r.deep],
    glowAt: [...r.glowAt],
    haze: r.haze * water.strength,
    ripples: r.ripples * water.strength,
    scale: r.scale,
    surface: r.surface * water.strength,
    glow: r.glow * water.strength,
    bubbles: r.bubbles,
    big: r.big,
    strength: water.strength,
  };
}

/** The same inputs as one flat list, in the order the shader declares them. */
export const waterUniformList = (water: Water, box: { x: number; y: number; w: number; h: number }): number[] =>
  Object.values(waterUniforms(water, box)).flat();

/** Drawn over the photo with its own alpha (premultiplied). Lengths are in short sides of the photo. */
export const WATER_SKSL = `
uniform float2 origin;
uniform float2 size;
uniform float3 deep;
uniform float2 glowAt;
uniform float haze;
uniform float ripples;
uniform float scale;
uniform float surface;
uniform float glow;
uniform float bubbles;
uniform float big;
uniform float strength;

float2 hash2(float2 q) {
  float3 a = fract(q.xyx * float3(0.1031, 0.1030, 0.0973));
  a += dot(a, a.yzx + 33.33);
  return fract((a.xx + a.yz) * a.zy);
}

float noise(float2 q) {
  float2 i = floor(q);
  float2 f = fract(q);
  float2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i).x, hash2(i + float2(1, 0)).x, u.x),
             mix(hash2(i + float2(0, 1)).x, hash2(i + float2(1, 1)).x, u.x), u.y);
}

// Bright lines where two cells meet: the net of light the sun throws through moving water.
float web(float2 q) {
  q += 0.55 * float2(noise(q * 1.3 + 7.0), noise(q * 1.3 + 31.0));
  float2 i = floor(q);
  float2 f = fract(q);
  float a = 8.0;
  float b = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      float2 g = float2(float(x), float(y));
      float d = length(g + 0.12 + 0.76 * hash2(i + g) - f);
      if (d < a) { b = a; a = d; } else if (d < b) { b = d; }
    }
  }
  return pow(1.0 - smoothstep(0.0, 0.34, b - a), 2.5);
}

// How crowded with bubbles a spot is: they gather in drifts and keep off the middle, where people usually are.
float crowd(float2 uv) {
  float2 off = (uv * min(size.x, size.y) / size - 0.5) * 2.0;
  float clear = smoothstep(0.30, 0.95, length(off * float2(0.85, 0.9)));
  return bubbles * clear * (0.25 + 0.75 * smoothstep(0.30, 0.72, noise(uv * 2.3 + 41.0)));
}

// One bubble at most in each cell, asked for once per cell so none is cut in half: a thin bright rim, a soft body and a spark of light. Returns (light, shade).
float2 bubble(float2 uv, float2 shift, float cells, float share, float seed, float least, float px) {
  float2 q = (uv + shift) * cells;
  float2 i = floor(q);
  float2 h = hash2(i + seed);
  float2 k = hash2(i + seed + 57.0);
  if (h.x > share * crowd((i + 0.5) / cells - shift)) return float2(0);
  float r = mix(least, 0.44, k.x * k.x);
  float2 c = float2(r) + (1.0 - 2.0 * r) * float2(h.y, k.y);
  float2 d = (fract(q) - c) / r;
  // Slightly squashed and leaning, as bubbles are.
  d = float2(d.x + 0.12 * d.y * (h.y - 0.5), d.y * (1.0 + 0.16 * k.y));
  float t = length(d);
  float soft = clamp(px * cells / r, 0.04, 0.5);
  float inside = 1.0 - smoothstep(1.0 - soft, 1.0, t);
  float rim = smoothstep(0.62, 0.93, t) * inside;
  float upper = 0.45 + 0.55 * smoothstep(0.5, -0.8, d.y);
  float spark = 1.0 - smoothstep(0.10, 0.26, length(d - float2(-0.36, -0.42)));
  float sheen = 0.5 * smoothstep(0.25, 0.75, t) * smoothstep(0.1, 0.9, d.y) * inside;
  return float2(clamp(rim * upper + spark * inside + 0.10 * inside + 0.35 * sheen, 0.0, 1.0), inside * (1.0 - rim) * 0.16);
}

half4 main(float2 p) {
  float unit = min(size.x, size.y);
  float2 at = (p - origin) / size;
  float2 uv = (p - origin) / unit;
  float px = 1.0 / unit;
  float2 off = (at - 0.5) * 2.0;
  float edge = length(off * float2(0.85, 0.9));

  // Water between the camera and the scene, thicker toward the edges.
  float murk = haze * (0.18 + 0.82 * smoothstep(0.25, 1.35, edge + 0.18 * (noise(uv * 2.2) - 0.5)));
  float3 color = deep * murk;
  float alpha = murk;

  float light = 0.0;
  if (ripples > 0.0) {
    float2 q = uv * float2(scale, scale * 1.35);
    float net = web(q) * 0.75 + web(q * 1.9 + 13.0) * 0.35;
    // The middle, where people usually are, gets a lighter touch.
    light += ripples * net * mix(0.32, 1.0, smoothstep(0.2, 1.0, edge)) * (0.55 + 0.45 * noise(uv * 1.7 + 5.0));
  }
  if (surface > 0.0) {
    float wave = 0.075 + 0.05 * noise(float2(uv.x * 3.0, 2.0)) + 0.02 * noise(float2(uv.x * 11.0, 8.0));
    float top = 1.0 - smoothstep(wave * 0.35, wave * 1.7, uv.y);
    float broken = noise(float2(uv.x * 9.0, uv.y * 46.0)) * 0.6 + noise(float2(uv.x * 23.0, uv.y * 90.0)) * 0.4;
    light += surface * top * smoothstep(0.38, 0.78, broken);
    float line = 1.0 - smoothstep(0.0, 0.012, abs(uv.y - wave));
    light += surface * 0.55 * line * smoothstep(0.3, 0.7, noise(float2(uv.x * 8.0, 3.0)));
  }
  if (glow > 0.0) {
    float2 g = (at - glowAt) * size / unit;
    light += glow * exp(-dot(g, g) * 9.0);
  }

  float shade = 0.0;
  if (bubbles > 0.0) {
    float2 s = bubble(uv, float2(0), 46.0, 0.75, 3.0, 0.16, px);
    s = max(s, bubble(uv, float2(0.37), 25.0, 0.5, 19.0, 0.14, px));
    s = max(s, bubble(uv, float2(0.71), 12.0, 0.32, 43.0, 0.16, px));
    if (big > 0.0) s = max(s, bubble(uv, float2(0.13), 4.5, big * 0.8, 71.0, 0.2, px));
    light = max(light, s.x * strength * 0.92);
    shade = s.y * strength;
  }

  color = color * (1.0 - shade) + deep * 0.6 * shade;
  alpha = alpha + shade * (1.0 - alpha);
  light = clamp(light, 0.0, 1.0);
  color = mix(color, float3(0.94, 1.0, 1.0), light);
  alpha = mix(alpha, 1.0, light);
  return half4(half3(min(color, float3(alpha))), half(alpha));
}`;
