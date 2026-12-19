import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import '@/components/focusRing';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';

/** A shortcut card. `hint` shows on desktop; a phone's four-across grid has room for the name only. */
export function ToolTile({
  icon,
  label,
  hint,
  onPress,
  disabled,
}: {
  icon: IconName;
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, hint ? styles.tileWide : null, pressed && { backgroundColor: Colors.line }, disabled && { opacity: 0.5 }]}>
      <Icon name={icon} size={hint ? 26 : 24} color={Colors.cream} />
      <Text style={[styles.label, !hint && styles.labelCentered]}>{label}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  tileWide: { alignItems: 'flex-start', justifyContent: 'flex-start', padding: Spacing.lg, gap: Spacing.sm, minHeight: 124 },
  label: { ...Type.small, fontSize: 14, color: Colors.cream },
  // A long name wraps to a second line in a narrow tile instead of being cut.
  labelCentered: { textAlign: 'center' },
  hint: { ...Type.small, fontWeight: '400', color: Colors.muted },
});
