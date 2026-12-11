/** Browsers give Skia no system fonts, so the web app bundles Noto Color Emoji (SIL OFL) for emoji. */
export const EMOJI_FONTS: Record<string, number[]> = {
  'Noto Color Emoji': [require('@/assets/fonts/NotoColorEmoji-COLRv1-noflags.ttf')],
};
