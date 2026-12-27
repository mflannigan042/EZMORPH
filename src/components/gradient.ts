import { Platform, type ViewStyle } from 'react-native';

import { Colors, LoaderColors } from '@/constants/theme';

const CSS = `linear-gradient(135deg, ${Colors.emberStart}, ${Colors.emberEnd})`;

/**
 * The steel gradient for primary actions. Web uses CSS `backgroundImage`; phones use React
 * Native's own gradient style (no extra native module). Without either, it stays solid orange.
 */
export const emberGradient = Platform.select<ViewStyle>({
  web: { backgroundColor: Colors.emberHot, backgroundImage: CSS } as ViewStyle,
  default: { backgroundColor: Colors.emberHot, experimental_backgroundImage: CSS } as ViewStyle,
}) as ViewStyle;

const LOADER_CSS = `linear-gradient(180deg, ${LoaderColors.top}, ${LoaderColors.middle}, ${LoaderColors.bottom})`;

/** The backdrop of the AI loader. Without gradients it is the solid middle color. */
export const loaderGradient = Platform.select<ViewStyle>({
  web: { backgroundColor: LoaderColors.middle, backgroundImage: LOADER_CSS } as ViewStyle,
  default: { backgroundColor: LoaderColors.middle, experimental_backgroundImage: LOADER_CSS } as ViewStyle,
}) as ViewStyle;

/** A translucent radial glow that fades out around the selected control's base surface. */
export const selectionGlow: ViewStyle = {
  backgroundImage: `radial-gradient(ellipse farthest-corner at 50% 100%, ${Colors.glowSoft} 0%, transparent 82%)`,
};
