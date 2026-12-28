import type { Crop } from '../editor/cropBox.ts';
import { croppedSize } from '../editor/fit.ts';

/**
 * The photo's own pixels after rotation and crop, as whole numbers of at least 1 x 1. Above
 * `maxPixels` it shrinks in proportion (the upscaler's 17 MP limit), so a result is never resized back.
 */
export function originalOutputSize(
  iw: number,
  ih: number,
  rotation: number,
  crop: Crop,
  maxPixels = 17_000_000,
): { width: number; height: number; scaled: boolean } {
  const c = croppedSize(iw, ih, rotation, crop);
  let width = Math.max(1, Math.round(c.w));
  let height = Math.max(1, Math.round(c.h));
  if (width * height <= maxPixels) return { width, height, scaled: false };
  const k = Math.sqrt(maxPixels / (width * height));
  width = Math.max(1, Math.floor(width * k));
  height = Math.max(1, Math.floor(height * k));
  // A side pinned at 1 can leave the other too long for the cap.
  if (height === 1) width = Math.max(1, Math.min(width, Math.floor(maxPixels)));
  if (width === 1) height = Math.max(1, Math.min(height, Math.floor(maxPixels)));
  return { width, height, scaled: true };
}
