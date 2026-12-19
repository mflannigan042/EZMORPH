const STEP = 0.05;
const BIG_STEP = 0.1;

const clamp = (x: number) => Math.min(1, Math.max(0, Math.round(x * 1000) / 1000));

/** Where the divider goes for a key (arrows 5 percent, Page keys 10, Home and End the ends), or null when the key isn't one of ours. */
export function keySplit(split: number, key: string): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clamp(split + STEP);
    case 'ArrowLeft':
    case 'ArrowDown':
      return clamp(split - STEP);
    case 'PageUp':
      return clamp(split + BIG_STEP);
    case 'PageDown':
      return clamp(split - BIG_STEP);
    case 'Home':
      return 0;
    case 'End':
      return 1;
    default:
      return null;
  }
}
