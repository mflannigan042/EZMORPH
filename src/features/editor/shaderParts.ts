/** Pieces shared by the filter shaders (underwater.ts, effects.ts). Plain strings, so their numbers can be tested. */

/** Repeatable noise. */
export const NOISE_SKSL = `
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
`;

/** What `PHOTO_SKSL` reads. Declared first in both shaders. */
export const PHOTO_UNIFORMS = `
uniform shader image;
uniform float2 origin;
uniform float2 size;
uniform float4 toRed;
uniform float4 toGreen;
uniform float4 toBlue;`;

/** The photo with the person's adjustments. Color is premultiplied, so see-through edges blur cleanly. */
export const PHOTO_SKSL = `
float4 photo(float2 at) {
  float4 c = float4(image.eval(origin + clamp(at, float2(0.002), float2(0.998)) * size));
  float4 rgb1 = float4(c.rgb / max(c.a, 0.001), 1.0);
  return float4(clamp(float3(dot(toRed, rgb1), dot(toGreen, rgb1), dot(toBlue, rgb1)), 0.0, 1.0) * c.a, c.a);
}
`;

export type Area = { x: number; y: number; w: number; h: number };

/** Values for `PHOTO_UNIFORMS`: the photo's box, and the adjustments as a 4x5 color matrix (its alpha column is left out). */
export function photoUniforms(matrix: number[], box: Area) {
  const row = (i: number) => [0, 1, 2, 4].map((c) => matrix[i * 5 + c]);
  return { origin: [box.x, box.y], size: [box.w, box.h], toRed: row(0), toGreen: row(1), toBlue: row(2) };
}
