/** Spoken names for every colour swatch in the app, so a screen reader says "Coral", not "#FF7A59". */
const NAMES: Record<string, string> = {
  '#FFFFFF': 'White',
  '#080C12': 'Abyssal Ink',
  '#111923': 'Abyssal Panel',
  '#202D3B': 'Abyssal Steel',
  '#8299B2': 'Steel Blue',
  '#C4D0DC': 'Pale Steel',
  '#8CC8FF': 'Sky Blue',
  '#6EA6E6': 'Cornflower Blue',
  '#0C1318': 'Ink',
  '#141E25': 'Dark teal',
  '#F3EDE5': 'Cream',
  '#D8A164': 'Orange',
  '#F0A54E': 'Bright orange',
  '#9F5437': 'Rust',
  '#25424B': 'Deep teal',
  '#3CC3DC': 'Teal',
  '#F2D45C': 'Yellow',
  '#E85D75': 'Red',
  '#FF8FB1': 'Pink',
  '#FF7A59': 'Coral',
  '#2F7DE1': 'Blue',
  '#58C97A': 'Green',
  '#8A9AA5': 'Grey',
};

/** The colour's name, or its hex when it isn't a known swatch. */
export const colorName = (hex: string): string => NAMES[hex.toUpperCase()] ?? hex;

/** True when dark text reads better on this colour than light text (the check mark on a selected swatch). */
export function isLightColor(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3;
}
