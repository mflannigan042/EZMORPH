/** Caption fonts bundled with the app (all SIL Open Font License; see assets/fonts/README.md). */
export const CAPTION_FONTS = [
  { id: 'lexend', name: 'Clean', source: require('@/assets/fonts/Lexend_700Bold.ttf') },
  { id: 'bebas', name: 'Bold', source: require('@/assets/fonts/BebasNeue_400Regular.ttf') },
  { id: 'playfair', name: 'Classic', source: require('@/assets/fonts/PlayfairDisplay_700Bold.ttf') },
  { id: 'pacifico', name: 'Script', source: require('@/assets/fonts/Pacifico_400Regular.ttf') },
] as const;

export type CaptionFontId = (typeof CAPTION_FONTS)[number]['id'];

export const CAPTION_COLORS = ['#FFFFFF', '#141E25', '#F0A54E', '#3CC3DC', '#E85D75', '#F3EDE5'] as const;
