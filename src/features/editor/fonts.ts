import { EMOJI_FONTS } from './emojiFont';

/**
 * Text fonts bundled with the app (SIL Open Font License or Apache 2.0; see
 * assets/fonts/README.md). `family` is the name each font is registered under
 * in Skia's font manager. Keep existing ids: saved projects refer to them.
 */
export const TEXT_FONTS = [
  { id: 'lexend', name: 'Clean', family: 'Lexend', source: require('@/assets/fonts/Lexend_700Bold.ttf') },
  { id: 'bebas', name: 'Bold', family: 'Bebas Neue', source: require('@/assets/fonts/BebasNeue_400Regular.ttf') },
  { id: 'playfair', name: 'Classic', family: 'Playfair Display', source: require('@/assets/fonts/PlayfairDisplay_700Bold.ttf') },
  { id: 'pacifico', name: 'Script', family: 'Pacifico', source: require('@/assets/fonts/Pacifico_400Regular.ttf') },
  { id: 'anton', name: 'Poster', family: 'Anton', source: require('@/assets/fonts/Anton-Regular.ttf') },
  { id: 'archivo', name: 'Heavy', family: 'Archivo Black', source: require('@/assets/fonts/ArchivoBlack-Regular.ttf') },
  { id: 'abril', name: 'Elegant', family: 'Abril Fatface', source: require('@/assets/fonts/AbrilFatface-Regular.ttf') },
  { id: 'lobster', name: 'Retro', family: 'Lobster', source: require('@/assets/fonts/Lobster-Regular.ttf') },
  { id: 'sacramento', name: 'Signature', family: 'Sacramento', source: require('@/assets/fonts/Sacramento-Regular.ttf') },
  { id: 'marker', name: 'Marker', family: 'Permanent Marker', source: require('@/assets/fonts/PermanentMarker-Regular.ttf') },
  { id: 'bangers', name: 'Comic', family: 'Bangers', source: require('@/assets/fonts/Bangers-Regular.ttf') },
  { id: 'righteous', name: 'Rounded', family: 'Righteous', source: require('@/assets/fonts/Righteous-Regular.ttf') },
  { id: 'shrikhand', name: 'Chunky', family: 'Shrikhand', source: require('@/assets/fonts/Shrikhand-Regular.ttf') },
  { id: 'bungee', name: 'Sign', family: 'Bungee', source: require('@/assets/fonts/Bungee-Regular.ttf') },
  { id: 'typewriter', name: 'Typewriter', family: 'Special Elite', source: require('@/assets/fonts/SpecialElite-Regular.ttf') },
] as const;

export type TextFontId = (typeof TEXT_FONTS)[number]['id'];

/** Families tried, in order, for characters the chosen font lacks (arrows, ★, ✓, emoji). */
export const FALLBACK_FAMILIES = ['Noto Sans Math', ...Object.keys(EMOJI_FONTS)];

/** Everything for Skia's useFonts: the text fonts, the symbol fallback and (on web) the emoji font. */
export const FONT_SOURCES: Record<string, number[]> = {
  ...Object.fromEntries(TEXT_FONTS.map((f) => [f.family, [f.source]])),
  'Noto Sans Math': [require('@/assets/fonts/NotoSansMath-Regular.ttf')],
  ...EMOJI_FONTS,
};

export function familyOf(fontId: string): string {
  return (TEXT_FONTS.find((f) => f.id === fontId) ?? TEXT_FONTS[0]).family;
}

export const TEXT_COLORS = [
  '#FFFFFF',
  '#141E25',
  '#F3EDE5',
  '#F0A54E',
  '#F2D45C',
  '#E85D75',
  '#FF8FB1',
  '#B583F2',
  '#3CC3DC',
  '#2F7DE1',
  '#58C97A',
  '#8A9AA5',
] as const;
