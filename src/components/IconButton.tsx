import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

import './focusRing';
import { Icon, type IconName } from './Icon';
import { GlowOverlay } from './GlowOverlay';
import { HoverPressable } from './HoverPressable';

/**
 * A round 40 px icon button inside a 44 px touch area (react-native-web ignores hitSlop, so the
 * area is real size). `label` is what a screen reader says; `disabled` sets aria-disabled on web.
 */
export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  tone = 'raised',
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'raised' | 'ghost';
}) {
  return (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hoverGlowRadius={20}
      onPress={onPress}
      style={({ pressed }) => [styles.target, pressed && { opacity: 0.8 }, disabled && { opacity: 0.4 }]}>
      {({ pressed }) => (
        <View style={[styles.button, tone === 'raised' && styles.raised]}>
          {pressed ? <GlowOverlay radius={20} /> : null}
          <Icon name={icon} size={20} />
        </View>
      )}
    </HoverPressable>
  );
}

const styles = StyleSheet.create({
  target: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  button: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  raised: { backgroundColor: Colors.raised, borderWidth: 1, borderColor: Colors.line },
});
