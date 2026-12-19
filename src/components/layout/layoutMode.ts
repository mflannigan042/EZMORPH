import { Layout } from '../../constants/theme.ts';

export type LayoutMode = 'phone' | 'desktop';

/** The desktop shell is web only; phones and tablets in the app always get the phone layout. */
export const layoutFor = (width: number, os: string): LayoutMode =>
  os === 'web' && width >= Layout.desktopMin ? 'desktop' : 'phone';

export const railWidthFor = (width: number): 232 | 72 => (width >= Layout.wideRailMin ? Layout.railWide : Layout.railNarrow);
