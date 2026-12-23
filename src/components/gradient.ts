import { Platform, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';

const CSS = `linear-gradient(135deg, ${Colors.emberStart}, ${Colors.emberEnd})`;

/**
 * The steel gradient for primary actions. Web uses CSS `backgroundImage`; phones use React
 * Native's own gradient style (no extra native module). Without either, it stays solid orange.
 */
export const emberGradient = Platform.select<ViewStyle>({
  web: { backgroundColor: Colors.emberHot, backgroundImage: CSS } as ViewStyle,
  default: { backgroundColor: Colors.emberHot, experimental_backgroundImage: CSS } as ViewStyle,
}) as ViewStyle;

/** A translucent lower-edge glow that leaves the selected control's base surface visible. */
export const selectionGlow: ViewStyle = {
  backgroundImage: `linear-gradient(to bottom, transparent 56%, ${Colors.glowSoft} 100%)`,
};
