/** Enlarging photos with Google's Vertex AI upscaler. Keep in step with functions/src/upscaleRules.ts. */
export const UPSCALE_FACTORS = [
  { id: 'x2', scale: 2, label: '2x' },
  { id: 'x3', scale: 3, label: '3x' },
  { id: 'x4', scale: 4, label: '4x' },
] as const;

export type UpscaleFactor = (typeof UPSCALE_FACTORS)[number]['id'];

/** The upscaler refuses results above 17 megapixels. */
export const MAX_OUTPUT_PIXELS = 17_000_000;

/** The factors whose result stays within the limit for a photo of this size. */
export function factorsFor(width: number, height: number): UpscaleFactor[] {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) return [];
  return UPSCALE_FACTORS.filter((f) => width * height * f.scale * f.scale <= MAX_OUTPUT_PIXELS).map((f) => f.id);
}

export const scaleOf = (id: UpscaleFactor): number => UPSCALE_FACTORS.find((f) => f.id === id)?.scale ?? 1;

/** The largest photo (in megapixels) that can still be enlarged 2x. */
export const MAX_ENLARGEABLE_MP = MAX_OUTPUT_PIXELS / 4 / 1_000_000;
