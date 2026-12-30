/**
 * Rules for Batch: how big each output photo is, and how a run is summarised. Pure, no imports.
 */

/** Most photos in one batch on any plan (`batchPhotos` in constants/plans.ts says how many each has). Keeps memory and the ZIP file at a sensible size. */
export const MAX_BATCH = 50;

export type BatchSize =
  | { kind: 'destination'; width: number; height: number }
  /** Keep each photo's own shape and scale it so its longest side is `longest` px (null keeps the original size). */
  | { kind: 'scale'; longest: number | null };

/** Longest-side choices for the "keep shape" mode. */
export const LONGEST_SIDES = [4096, 3000, 2048, 1600, 1080, 720] as const;

/** Output size in pixels for one photo. Never larger than 8192 on a side, and never smaller than 1 px. */
export function outputSize(size: BatchSize, srcW: number, srcH: number): { width: number; height: number } {
  if (size.kind === 'destination') return { width: size.width, height: size.height };
  const long = Math.max(srcW, srcH);
  const k = Math.min(size.longest ?? long, 8192) / long;
  return { width: Math.max(1, Math.round(srcW * k)), height: Math.max(1, Math.round(srcH * k)) };
}

export type BatchOutcome = { done: number; failed: { name: string; reason: string }[]; canceled: boolean; total: number };

/** One sentence about how the run went, for the screen. */
export function describeBatch(o: BatchOutcome, where: string): string {
  const photos = (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`;
  if (o.canceled) {
    return o.done > 0 ? `Stopped after ${photos(o.done)}. Those are ${where}.` : 'Stopped. Nothing was saved.';
  }
  if (o.failed.length === 0) return `Done. ${photos(o.done)} ${o.done === 1 ? 'is' : 'are'} ${where}.`;
  const first = o.failed[0];
  const more = o.failed.length > 1 ? ` and ${o.failed.length - 1} more` : '';
  return `${photos(o.done)} done, ${o.failed.length} didn’t work: ${first.name}${more}. ${first.reason}`;
}
