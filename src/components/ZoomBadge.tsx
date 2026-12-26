import { Platform, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

import { Icon } from './Icon';

const hasTouch = () => Platform.OS !== 'web' || (globalThis.matchMedia?.('(any-pointer: coarse)').matches ?? false);

/**
 * Over a preview, never exported. Touch screens always say "Pinch to zoom" (with the zoom once it changes);
 * others show just the zoom. It sits at the top, clear of the filter drawer.
 */
export function ZoomBadge({ zoom, left, top, hintOnly }: { zoom: number; left?: number; top?: number; hintOnly?: boolean }) {
  if (hintOnly && !hasTouch()) return null;
  const at = left === undefined || top === undefined ? styles.corner : { left, top };
  const touch = hasTouch();
  const percent = `${Math.round(zoom * 100)}%`;
  return (
    <View pointerEvents="none" style={[styles.badge, at]}>
      {touch ? <Icon name="pinch" size={18} /> : null}
      <Text style={styles.text}>{!touch ? percent : zoom === 1 ? 'Pinch to zoom' : `Pinch to zoom · ${percent}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, borderRadius: Radius.pill, backgroundColor: Colors.scrim },
  corner: { right: Spacing.sm, top: Spacing.sm },
  text: { color: Colors.cream, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
