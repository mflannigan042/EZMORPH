import { Platform, type ViewStyle } from 'react-native';

import { Colors, GlassColors } from '@/constants/theme';

const CSS = `linear-gradient(135deg, ${Colors.emberStart}, ${Colors.emberEnd})`;

/**
 * The steel gradient for primary actions. Web uses CSS `backgroundImage`; phones use React
 * Native's own gradient style (no extra native module). Without either, it stays solid orange.
 */
export const emberGradient = Platform.select<ViewStyle>({
  web: { backgroundColor: Colors.emberHot, backgroundImage: CSS } as ViewStyle,
  default: { backgroundColor: Colors.emberHot, experimental_backgroundImage: CSS } as ViewStyle,
}) as ViewStyle;

const GLASS = `linear-gradient(180deg, ${GlassColors.top}, ${GlassColors.middle} 45%, ${GlassColors.bottom})`;

/** The glass in the phone's tool strip. Without gradients it is evenly clear. */
export const glassGradient = Platform.select<ViewStyle>({
  web: { backgroundImage: GLASS } as ViewStyle,
  default: { backgroundColor: GlassColors.middle, experimental_backgroundImage: GLASS } as ViewStyle,
}) as ViewStyle;

/** A translucent radial glow that fades out around the selected control's base surface. */
export const selectionGlow: ViewStyle = {
  backgroundImage: `radial-gradient(ellipse farthest-corner at 50% 100%, ${Colors.glowSoft} 0%, transparent 82%)`,
};
