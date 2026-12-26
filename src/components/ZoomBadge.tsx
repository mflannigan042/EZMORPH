import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

/** The current zoom, shown over a preview. Never part of the export. */
export function ZoomBadge({ zoom, left, top }: { zoom: number; left?: number; top?: number }) {
  const at = left === undefined || top === undefined ? styles.corner : { left, top };
  return (
    <View pointerEvents="none" style={[styles.badge, at]}>
      <Text style={styles.text}>{Math.round(zoom * 100)}%</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, backgroundColor: Colors.scrim },
  corner: { right: Spacing.sm, bottom: Spacing.sm },
  text: { color: Colors.cream, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
