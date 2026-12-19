import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

const ARM = 22;
const THICK = 3;

/** Rule-of-thirds lines and four corner brackets over the preview. Drawn only; touches go through to the photo. */
export function CropGrid() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[1, 2].map((i) => (
        <View key={`v${i}`} style={[styles.line, { left: `${(i * 100) / 3}%`, top: 0, bottom: 0, width: 1 }]} />
      ))}
      {[1, 2].map((i) => (
        <View key={`h${i}`} style={[styles.line, { top: `${(i * 100) / 3}%`, left: 0, right: 0, height: 1 }]} />
      ))}
      <View style={[styles.corner, { top: 0, left: 0, borderTopWidth: THICK, borderLeftWidth: THICK }]} />
      <View style={[styles.corner, { top: 0, right: 0, borderTopWidth: THICK, borderRightWidth: THICK }]} />
      <View style={[styles.corner, { bottom: 0, left: 0, borderBottomWidth: THICK, borderLeftWidth: THICK }]} />
      <View style={[styles.corner, { bottom: 0, right: 0, borderBottomWidth: THICK, borderRightWidth: THICK }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute', backgroundColor: Colors.cream, opacity: 0.55 },
  corner: { position: 'absolute', width: ARM, height: ARM, borderColor: Colors.cream },
});
