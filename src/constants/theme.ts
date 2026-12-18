/**
 * EZMorph brand tokens. The app uses one dark look on every platform.
 * Colors come from the EZMorph brand sheet; keep new UI on these tokens.
 */
export const Colors = {
  ink: '#0C1318', // page background
  panel: '#141E25', // brand dark: panels, sheets
  raised: '#1B2830', // buttons and chips at rest
  line: '#26363F', // borders and dividers
  tide: '#25424B', // brand deep teal
  glow: '#3CC3DC', // teal highlight from the logo
  ember: '#D8A164', // brand orange
  emberHot: '#F0A54E', // brighter orange for primary actions
  rust: '#9F5437', // brand rust
  cream: '#F3EDE5', // primary text
  muted: '#93A4AC', // secondary text
  onEmber: '#1A1008', // text on orange buttons
  danger: '#E5675C',
  edge: '#62767F', // borders of inputs and other controls that need 3:1 against the panel (WCAG 1.4.11)
  selected: '#2A2A22', // background of a selected chip
  planSelected: '#1F2420', // background of the selected plan on the paywall
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 18,
  pill: 999,
} as const;

export const Type = {
  hero: { fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400' as const },
  label: { fontSize: 12, fontWeight: '700' as const, letterSpacing: 1.4 },
  small: { fontSize: 13, fontWeight: '500' as const },
} as const;

export const MaxContentWidth = 560;
