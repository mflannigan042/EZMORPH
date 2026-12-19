export type LayoutMode = 'phone' | 'desktop';

const DESKTOP_MIN = 960;
const WIDE_RAIL_MIN = 1180;

/** The desktop shell is web only; phones and tablets in the app always get the phone layout. */
export const layoutFor = (width: number, os: string): LayoutMode =>
  os === 'web' && width >= DESKTOP_MIN ? 'desktop' : 'phone';

export const railWidthFor = (width: number): 232 | 72 => (width >= WIDE_RAIL_MIN ? 232 : 72);
