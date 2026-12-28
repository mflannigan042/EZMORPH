/**
 * The settings of the area behind the photo, shared by the editor and Collage. Pure, so it can be tested.
 * `blur` is the stored name of the photo background (it was the only, always blurred, one at first).
 */
import { parseColor, rgbaToHex } from '../color/colorMath.ts';

export type BackgroundKind = 'blur' | 'color' | 'gradient' | 'transparent';

export type BackdropSettings = {
  /** The gradient's two colors and how strongly it runs from the first to the second, 0..100. */
  gradientFrom?: string;
  gradientTo?: string;
  gradientIntensity?: number;
  /** 0..100. Unset means fully blurred for a photo and not blurred for a color or gradient. */
  bgBlur?: number;
  /** An imported background photo as a `data:` URI, or one of our own (see art/artIds.ts); unset uses the current photo. */
  bgPhoto?: string;
  /** Changes when one of our own pictures has loaded (see useArt), so the screen is drawn again. Never saved. */
  artTick?: number;
  /** 1..3, how far into the background photo. */
  bgZoom?: number;
  /** The outline the background is cut to (see shape.ts); unset fills the canvas. */
  bgShape?: string;
};

export const GRADIENT_DEFAULTS = { from: '#F0A54E', to: '#25424B', intensity: 100 } as const;
export const BG_ZOOM_MAX = 3;

export const blurOf = (kind: BackgroundKind, blur: number | undefined) => (kind === 'transparent' ? 0 : (blur ?? (kind === 'blur' ? 100 : 0)));

/** What a JPG puts around a background shape: white, or dark when a light flat color would hide the shape on white. */
export function matteFor(kind: string, color: string): string {
  if (kind !== 'color') return '#FFFFFF';
  const { r, g, b } = parseColor(color);
  return 0.299 * r + 0.587 * g + 0.114 * b > 200 ? '#0C1318' : '#FFFFFF';
}

/** The gradient's start and end. At intensity 0 both are the first color; at 100 the end is the second. */
export function gradientColors(s: BackdropSettings): [string, string] {
  const from = s.gradientFrom ?? GRADIENT_DEFAULTS.from;
  const a = parseColor(from);
  const b = parseColor(s.gradientTo ?? GRADIENT_DEFAULTS.to);
  const t = Math.min(100, Math.max(0, s.gradientIntensity ?? GRADIENT_DEFAULTS.intensity)) / 100;
  const mix = (x: number, y: number) => x + (y - x) * t;
  return [from, rgbaToHex({ r: mix(a.r, b.r), g: mix(a.g, b.g), b: mix(a.b, b.b), a: 1 })];
}
