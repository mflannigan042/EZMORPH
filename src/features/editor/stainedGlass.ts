/**
 * The Stained Glass filter: the photo as panes of bright glass held by black lead. The panes are the cells around
 * scattered points; each takes the color of the photo behind it, turned and lit a little differently from its neighbors,
 * and lets enough of the photo through that faces can be made out. Our own drawing, with no picture files.
 * No Skia import here, so the numbers can be tested.
 */
import { NOISE_SKSL, PHOTO_SKSL, PHOTO_UNIFORMS } from './shaderParts.ts';

export const GLASS_ID = 'stained-glass';

/** Draws the photo (`image`, in the same coordinates as the box) as glass. Lengths are in short sides. */
export const GLASS_SKSL = `${PHOTO_UNIFORMS}
uniform float strength;

// How many panes fit across the short side, and how much of the photo shows through them.
const float cells = 9.0;
const float keep = 0.70;
${NOISE_SKSL}${PHOTO_SKSL}
float bright(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }
float3 seenAt(float2 at) { float4 c = photo(at); return c.rgb / max(c.a, 0.001); }
float2 seed(float2 i) { return 0.10 + 0.80 * hash2(i + 7.0); }

half4 main(float2 p) {
  float unit = min(size.x, size.y);
  float2 uv = (p - origin) / size;
  float2 wide = size / unit;
  float2 q = uv * wide * cells;
  // Slightly bent, so the lead isn't ruler-straight.
  q += (float2(noise(q * 1.3 + 3.0), noise(q * 1.3 + 40.0)) - 0.5) * 0.16;

  // The pane this spot is in, then how far it is from the lead around it.
  float2 i0 = floor(q); float2 f0 = fract(q);
  float2 near = float2(0.0); float2 pane = float2(0.0); float best = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    float2 g = float2(float(x), float(y));
    float2 r = g + seed(i0 + g) - f0;
    float d = dot(r, r);
    if (d < best) { best = d; near = r; pane = g; }
  }
  float edge = 9.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    float2 g = pane + float2(float(x), float(y));
    float2 r = g + seed(i0 + g) - f0;
    float2 gap = r - near;
    if (dot(gap, gap) > 0.0001) edge = min(edge, dot(0.5 * (near + r), normalize(gap)));
  }
  float2 id = i0 + pane;
  float2 mid = (q + near) / cells / wide;

  // The pane's own color: the photo behind it, averaged.
  float3 glass = seenAt(mid) * 2.0;
  for (int k = 0; k < 8; k++) {
    float t = float(k) * 0.785;
    glass += seenAt(mid + float2(cos(t), sin(t)) * 0.30 / cells / wide);
  }
  glass /= 10.0;
  float4 here = photo(uv);
  float3 plain = here.rgb / max(here.a, 0.001);

  // Some of the picture stays inside the pane, so faces and shapes can still be made out.
  float shade = bright(glass);
  float2 e = float2(0.0035) / wide;
  float3 fine = (plain * 2.0 + seenAt(uv + e) + seenAt(uv - e) + seenAt(uv + float2(e.x, -e.y)) + seenAt(uv + float2(-e.x, e.y))) / 6.0;
  float3 tone = mix(glass, fine, keep * 0.55);
  float y = bright(tone);
  y = mix(y, bright(fine), keep);
  // A little extra contrast where the photo has detail, so eyes and edges stay.
  y = clamp(y + (bright(fine) - shade) * keep * 0.35, 0.0, 1.0);

  // Glass is never gray: dull panes lean to blue in the dark and to amber in the light, each its own way.
  float2 h = hash2(id + 21.0);
  float3 hue = tone - bright(tone);
  float dull = 1.0 - smoothstep(0.03, 0.20, length(hue));
  float3 cold = mix(float3(-0.05, -0.02, 0.17), float3(0.09, -0.06, 0.13), h.x);
  float3 warm = mix(float3(0.12, 0.03, -0.12), float3(0.13, -0.05, 0.02), h.y);
  hue = hue * 2.3 + dull * mix(cold, warm, smoothstep(0.25, 0.70, shade + (h.x - 0.5) * 0.25)) * 1.1;
  // Every pane is cut from a slightly different sheet: turned a little in color, lighter or darker.
  float a = (hash1(id + 63.0) - 0.5) * 0.95;
  hue = hue * cos(a) + cross(float3(0.57735), hue) * sin(a);
  y = clamp(y * (0.90 + 0.36 * hash1(id + 90.0)), 0.0, 1.0);
  float light = smoothstep(0.0, 0.98, y) * 0.86 + 0.06;
  // Pale panes keep some color, or they would look like empty holes.
  float3 c = light + hue * (0.45 + 0.9 * light) * mix(1.0, 1.35, smoothstep(0.55, 0.9, light));

  // Light coming through: brighter in the middle of a pane, with pale streaks swirled into the glass.
  float2 s = q * 0.85 + (h - 0.5) * 9.0;
  s += 1.1 * float2(fbm(s * 0.9), fbm(s * 0.9 + 9.0));
  float swirl = smoothstep(0.42, 0.78, noise(float2(s.x * 0.8 + s.y * 2.3, s.y * 0.7 - s.x * 0.5)));
  c *= 0.86 + 0.34 * smoothstep(0.02, 0.42, edge) + (h.y - 0.5) * 0.22;
  c += (0.10 + 0.55 * c) * (swirl - 0.30) * 0.42;
  c = clamp(c, 0.0, 1.0);

  // Black lead between the panes, with a faint shine along it.
  float thick = 0.040 + 0.014 * noise(q * 2.0);
  float soft = max(0.012, cells / unit * 0.9);
  float lead = 1.0 - smoothstep(thick - soft, thick + soft, edge);
  c *= mix(1.0, smoothstep(0.0, 0.17, edge), 0.45);
  c = mix(c, float3(0.022, 0.020, 0.030) + 0.05 * smoothstep(0.02, 0.0, edge), lead);
  c = mix(plain, c, strength);
  return half4(float4(c * here.a, here.a));
}`;
