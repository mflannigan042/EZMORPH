import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Spacing, Type } from '@/constants/theme';
import { OFFLINE_BANNER, useOffline } from '@/lib/network';

/**
 * A slim line at the top of every screen while the device is offline. It says what still works,
 * so a person who loses signal in the editor knows their photo is safe. It sits in the layout
 * (not over the screen), and it takes the top safe-area inset itself, so the screens under it
 * don't add a second gap.
 */
export function OfflineBanner() {
  const offline = useOffline();
  const insets = useSafeAreaInsets();
  if (!offline) return null;
  return (
    <View
      role="status"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.bar, { paddingTop: insets.top + Spacing.sm }]}>
      <Text style={styles.text}>{OFFLINE_BANNER}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: Colors.ember,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  text: { ...Type.small, color: Colors.cream, textAlign: 'center', lineHeight: 18 },
});
