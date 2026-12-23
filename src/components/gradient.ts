import { Platform, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';

const CSS = `linear-gradient(135deg, ${Colors.emberStart}, ${Colors.emberEnd})`;

/**
 * The steel highlight gradient, for the primary action. Web uses CSS `backgroundImage`; phones use React
 * Native's own gradient style (no extra native module). Without either, it stays solid orange.
 */
export const emberGradient = Platform.select<ViewStyle>({
  web: { backgroundColor: Colors.emberHot, backgroundImage: CSS } as ViewStyle,
  default: { backgroundColor: Colors.emberHot, experimental_backgroundImage: CSS } as ViewStyle,
}) as ViewStyle;
