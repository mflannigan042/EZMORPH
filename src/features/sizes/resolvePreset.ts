import { ALL_SIZES, SIZE_PRESETS, type SizeGroup, type SizePreset } from '../../constants/presets.ts';

/**
 * The size the editor works to: a platform preset, the typed custom size, or the photo's own size
 * (`original`, once the photo is decoded; 1080 x 1080 until then). Unknown ids use the first preset.
 */
export function resolvePreset(
  d: { presetId: string; customW: number; customH: number },
  original: { width: number; height: number } | null,
): SizePreset {
  if (d.presetId === 'custom') {
    return { id: 'custom', name: 'Custom size', short: 'Custom', width: d.customW, height: d.customH, group: 'Popular' };
  }
  if (d.presetId === 'original') {
    const { width, height } = original ?? { width: 1080, height: 1080 };
    return { id: 'original', name: 'Original size', short: 'Original', width, height, group: 'Popular' };
  }
  return ALL_SIZES.find((p) => p.id === d.presetId) ?? SIZE_PRESETS[0];
}

/** The picker tab a preset sits in: its destination, or Popular for the quick-pick row, Custom and Original size. */
export function sizeGroupFor(presetId: string): SizeGroup {
  const p = ALL_SIZES.find((x) => x.id === presetId);
  return p && !p.popular ? p.group : 'Popular';
}

/** The largest limit chip within a preset's file-size ask (the smallest if the ask is below all of them), or null for no ask. */
export function kbLimitFor(maxKB: number | undefined, limits: readonly number[]): number | null {
  if (!maxKB || maxKB <= 0 || limits.length === 0) return null;
  const sorted = [...limits].sort((a, b) => a - b);
  // An ask above every chip is already roomier than any limit on offer, so there is nothing to pre-select.
  if (maxKB > sorted[sorted.length - 1]) return null;
  return sorted.filter((k) => k <= maxKB).pop() ?? sorted[0];
}
