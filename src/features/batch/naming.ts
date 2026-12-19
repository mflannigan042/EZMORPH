/** `EZMorph-<preset>-<stamp>-<nn>.<ext>`. `nn` is the photo's place in the batch, padded to two digits and growing after 99. */
export function outputName(i: { index: number; presetId: string; stamp: string; ext: string }): string {
  return `EZMorph-${i.presetId}-${i.stamp}-${String(Math.trunc(i.index)).padStart(2, '0')}.${i.ext}`;
}
