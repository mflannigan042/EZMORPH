import { Platform, type ViewStyle } from 'react-native';

/**
 * For a preview that handles fingers itself (drag, pinch). Without it a phone's browser also zooms, scrolls or
 * refreshes the whole page. Use it on the preview only: the rest of the page must keep the browser's own zoom
 * (WCAG 1.4.4). Phone apps don't need it.
 */
export const ownsTouch = Platform.select<ViewStyle>({ web: { touchAction: 'none' } as ViewStyle, default: {} }) as ViewStyle;
