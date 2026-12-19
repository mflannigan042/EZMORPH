/** What identifies one size measurement. Kept apart from the hook so a test can pin which inputs count. */
export function estimateKey(a: {
  enabled: boolean;
  hasImage: boolean;
  state: unknown;
  width: number;
  height: number;
  slides: number;
  settings: unknown;
  fontsLoaded: boolean;
}): string | null {
  if (!a.enabled || !a.hasImage) return null;
  // Fonts count by whether they have loaded, since text draws differently without them.
  return JSON.stringify([a.state, a.width, a.height, a.slides, a.settings, a.fontsLoaded]);
}

/** A result may be shown only for the settings and photo it was measured on. */
export function isCurrent(result: { key: string; image: unknown } | null, key: string | null, image: unknown): boolean {
  return result !== null && key !== null && result.key === key && result.image === image;
}
