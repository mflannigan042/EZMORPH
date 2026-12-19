import { savedLabel } from '../export/spec.ts';

/**
 * The headline percentage in the Compress result. At Original size it compares with the file the user
 * brought; at any other size that file is a different picture, so it compares with full quality.
 */
export function headlineSaving(a: {
  atOriginalSize: boolean;
  originalBytes: number | null;
  fullBytes: number | null;
  bytes: number;
}): { label: string; against: 'your original file' | 'full quality' } | null {
  const pick =
    a.atOriginalSize && a.originalBytes !== null
      ? { base: a.originalBytes, against: 'your original file' as const }
      : a.fullBytes !== null
        ? { base: a.fullBytes, against: 'full quality' as const }
        : null;
  if (!pick) return null;
  const label = savedLabel(pick.base, a.bytes);
  return label ? { label, against: pick.against } : null;
}
