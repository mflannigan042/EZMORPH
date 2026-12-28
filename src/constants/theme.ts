/**
 * EZMorph brand tokens. The app uses one dark look on every platform.
 * Colors come from the EZMorph brand sheet; keep new UI on these tokens.
 */
export const Colors = {
  ink: '#080C12', // Abyssal Steel: page background
  panel: '#111923', // Abyssal Steel: panels, sheets
  raised: '#202D3B', // Abyssal Steel: elevated controls
  line: '#202D3B', // borders and dividers
  control: '#8299B2', // text-field borders and the unfilled slider track
  tide: '#111923', // brand deep steel
  glow: '#58C97A', // green highlight
  glowSoft: 'rgba(88,201,122,0.28)', // translucent active-control highlight
  ember: '#8299B2', // brand steel accent
  emberHot: '#8299B2', // primary action accent
  rust: '#9F5437', // brand rust
  white: '#FFFFFF', // titles, and the names of tools and buttons
  cream: '#8CC8FF', // brighter blue primary text
  muted: '#6EA6E6', // brighter blue secondary text
  onEmber: '#080C12', // text on steel-primary buttons
  danger: '#EC7A70',
  premium: '#F4C454', // the star on tools that need a paid plan
  chipOn: '#58C97A', // green selection accent
  onChipOn: '#080C12', // text on a selected pill or tile
  emberStart: '#C4D0DC', // primary action gradient, highlight end
  emberEnd: '#8299B2', // primary action gradient, steel end
  scrim: 'rgba(12,19,24,0.72)', // dim layer behind floating controls
  veil: 'rgba(17,25,35,0.93)', // a drawer that lets the panel behind it show faintly
  veilShade: 'rgba(0,0,0,0.2)', // light shade over the panel while that drawer is open
  edge: '#718999', // borders of inputs and other controls that need 3:1 against the panel (WCAG 1.4.11)
  selected: '#202D3B', // background of a selected chip
  planSelected: '#202D3B', // background of the selected plan on the paywall
} as const;

/** The full-screen "AI is working" loader (`src/features/ai/AiLoader.tsx`): a blue glow on a deep blue fade. */
export const LoaderColors = {
  disc: 'rgba(0,0,0,0.5)',
  letter: '#FFFFFF',
  sky: '#38BDF8',
  skyDeep: '#0284C7',
  blue: '#005DFF',
  blueSoft: '#60A5FA',
  navy: '#1E40AF',
  haloSky: 'rgba(56,189,248,0.3)',
  haloBlue: 'rgba(0,93,255,0.2)',
} as const;

/** The glass that slides to the chosen tool in the phone's tool strip (`ToolDock`). */
export const GlassColors = {
  well: '#05080C', // the dark strip the glass moves over
  top: 'rgba(214,230,246,0.24)',
  middle: 'rgba(160,190,220,0.12)',
  bottom: 'rgba(214,230,246,0.20)',
  rim: 'rgba(226,238,250,0.55)',
  shine: 'rgba(255,255,255,0.85)',
  bend: 'rgba(70,130,255,0.85)', // blue where the glass bends light at its sides
  halo: 'rgba(190,222,255,0.40)', // soft light behind the chosen icon
  shade: 'rgba(0,0,0,0.55)',
} as const;

/** Window widths that choose the layout. Desktop shell is web only. */
export const Layout = {
  desktopMin: 960,
  wideRailMin: 1180,
  railWide: 232,
  railNarrow: 72,
  panelWidth: 340,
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
  tile: 16,
  sheet: 24,
  pill: 999,
} as const;

export const Type = {
  hero: { fontSize: 34, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400' as const },
  label: { fontSize: 15, fontWeight: '800' as const, letterSpacing: 0.6 },
  /** The name on a button over the preview. Add no color: it is white. */
  button: { fontSize: 15, fontWeight: '700' as const, color: '#FFFFFF' },
  small: { fontSize: 13, fontWeight: '500' as const },
} as const;

export const MaxContentWidth = 560;
