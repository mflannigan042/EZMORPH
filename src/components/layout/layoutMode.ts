import { Layout } from '../../constants/theme.ts';

export type LayoutMode = 'phone' | 'desktop';

/** The desktop shell is web only; phones and tablets in the app always get the phone layout. */
export const layoutFor = (width: number, os: string): LayoutMode =>
  os === 'web' && width >= Layout.desktopMin ? 'desktop' : 'phone';

export const railWidthFor = (width: number): 232 | 72 => (width >= Layout.wideRailMin ? Layout.railWide : Layout.railNarrow);

/**
 * Tallest the tool panel may be on a phone layout, so the photo stays the biggest block: 30 percent of
 * the window, 26 percent when the window is under 700 tall, and never under 180.
 */
export const panelMaxHeightFor = (windowHeight: number): number =>
  Math.max(180, windowHeight * (windowHeight < 700 ? 0.26 : 0.3));
