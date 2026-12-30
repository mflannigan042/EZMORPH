/**
 * Lines of light that spread out from the logo: circles cut into thin upright slivers, each a little ahead of or behind
 * its neighbor, in the brand's blue, green and steel. Our own shader, in Skia's language, so phones and the web draw
 * the same thing. No Skia import here, so it can be tested.
 */
export const LOGO_GLOW_SKSL = `
uniform float2 size;
uniform float time;
uniform float logo;
uniform float soft;

float pick(float n) { return fract(sin(n * 91.7) * 4375.5); }

half4 main(float2 p) {
  float2 at = p / size * 2.0 - 1.0;
  // Slivers: about 3 px wide, whatever the size.
  float2 wide = float2(6.0, 3.0) / size;
  float2 cell = (floor(at / wide) + 0.5) * wide;
  float far = length(cell);
  float lead = pick(floor(at.x / wide.x)) * 0.42;

  float3 light = float3(0.0);
  for (int k = 0; k < 2; k++) {
    float run = fract(time * 0.11 + lead + float(k) * 0.5);
    // Each line starts behind the logo, brightens, and dies away before the edge.
    float power = sin(run * 3.14159) * 0.012;
    float3 gap = abs(far - (0.16 + 0.86 * run) - float3(0.0, 0.022, 0.044));
    float3 line = power / (gap + 0.004);
    light += float3(0.55, 0.78, 1.00) * line.x + float3(0.35, 0.79, 0.48) * line.y + float3(0.42, 0.55, 1.00) * line.z;
  }
  light *= smoothstep(1.0, 0.66, length(at));
  // Dark behind the logo and its name, so both stay easy to read. The logo input is the size of the letters.
  light *= 0.06 + 0.94 * smoothstep(0.85, soft, length((p - size * 0.5) / (logo * float2(2.7, 1.9))));
  light = 1.0 - exp(-light * 1.15);
  float a = clamp(max(light.r, max(light.g, light.b)), 0.0, 1.0);
  return half4(float4(light, a));
}`;

/** The moment shown when nothing may move, and where the movement starts. */
export const STILL_TIME = 3;

/** A flat glow fades in closer to the logo, or there would be no light above and below it. */
export const glowUniforms = (width: number, height: number, time: number, logo: number) => ({ size: [width, height], time, logo, soft: width > height ? 1.15 : 1.5 });

/** The room a flat glow takes around letters of this size. */
export const flatGlow = (letters: number) => ({ width: Math.round(letters * 10), height: Math.round(letters * 6.4) });

/** The same light for the browser's own graphics language, which counts pixels from the bottom left. */
export const glowGlsl = (): string =>
  `precision highp float;\nuniform float dense;${LOGO_GLOW_SKSL.replace(/\b(?:float|half)([234])\b/g, 'vec$1').replace('vec4 main(vec2 p)', 'vec4 glow(vec2 p)')}
void main() { gl_FragColor = glow(vec2(gl_FragCoord.x / dense, size.y - gl_FragCoord.y / dense)); }`;

/** Drawings a second. Plenty for slow lines, and half the work of every frame. */
const FPS = 30;

/** The light's own time. Gives the moment to draw, or null to leave the picture as it is; it rests while `busy`. */
export function glowClock(busy: () => boolean) {
  let last = 0;
  let gone = 0;
  return (now: number): number | null => {
    if (now - last < 1000 / FPS - 2 || busy()) return null;
    // Goes on from where it stopped, without a jump after a rest.
    gone += Math.min(now - last, 100) / 1000;
    last = now;
    return STILL_TIME + gone;
  };
}
