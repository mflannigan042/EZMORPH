import { Platform, StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

import { Icon } from './Icon';
import { steady } from './steady';

const hasTouch = () => Platform.OS !== 'web' || (globalThis.matchMedia?.('(any-pointer: coarse)').matches ?? false);

/** The photo's zoom, for the line under a preview so nothing covers the photo. Touch screens also get the pinch sign. */
function ZoomBadgeFace({ zoom }: { zoom: number }) {
  const touch = hasTouch();
  const percent = `${Math.round(zoom * 100)}%`;
  return (
    <View accessible accessibilityLabel={touch ? `Zoom ${percent}. Pinch the photo to zoom.` : `Zoom ${percent}`} style={styles.badge}>
      {touch ? <Icon name="pinch" size={18} /> : null}
      <Text style={styles.text}>{percent}</Text>
    </View>
  );
}

export const ZoomBadge = steady(ZoomBadgeFace);

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, minWidth: 44 },
  text: { color: Colors.cream, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
