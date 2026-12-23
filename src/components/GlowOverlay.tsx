import { StyleSheet, View } from 'react-native';

import { selectionGlow } from './gradient';

export function GlowOverlay({ radius }: { radius: number }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, selectionGlow, { borderRadius: radius }]} />;
}
