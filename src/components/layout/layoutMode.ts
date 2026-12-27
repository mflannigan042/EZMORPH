import { Layout } from '../../constants/theme.ts';

export type LayoutMode = 'phone' | 'desktop';

/** The desktop shell is web only; phones and tablets in the app always get the phone layout. */
export const layoutFor = (width: number, os: string): LayoutMode =>
  os === 'web' && width >= Layout.desktopMin ? 'desktop' : 'phone';

export const railWidthFor = (width: number): 232 | 72 => (width >= Layout.wideRailMin ? Layout.railWide : Layout.railNarrow);

/**
 * Tallest the tool panel may be on a phone layout, so the photo is by far the biggest block: 21 percent of
 * the window, and never under 140 (about three rows of controls). The rest of the panel scrolls.
 */
export const panelMaxHeightFor = (windowHeight: number): number =>
  Math.max(140, Math.round(windowHeight * 0.21));
