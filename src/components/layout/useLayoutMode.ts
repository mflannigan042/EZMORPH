import { Platform, useWindowDimensions } from 'react-native';

import { layoutFor, type LayoutMode } from './layoutMode';

export function useLayoutMode(): LayoutMode {
  const { width } = useWindowDimensions();
  return layoutFor(width, Platform.OS);
}
