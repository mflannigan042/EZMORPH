import { Platform, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

const hasTouch = () => Platform.OS !== 'web' || (globalThis.matchMedia?.('(any-pointer: coarse)').matches ?? false);

/** Over a preview, never exported: tells touch users they can pinch until they zoom, then shows the zoom. */
export function ZoomBadge({ zoom, left, top, hintOnly }: { zoom: number; left?: number; top?: number; hintOnly?: boolean }) {
  if (hintOnly && !hasTouch()) return null;
  const at = left === undefined || top === undefined ? styles.corner : { left, top };
  return (
    <View pointerEvents="none" style={[styles.badge, at]}>
      <Text style={styles.text}>{zoom === 1 && hasTouch() ? 'Pinch to zoom' : `${Math.round(zoom * 100)}%`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: Radius.pill, backgroundColor: Colors.scrim },
  corner: { right: Spacing.sm, bottom: Spacing.sm },
  text: { color: Colors.cream, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
