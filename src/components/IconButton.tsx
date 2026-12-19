import { Pressable, StyleSheet } from 'react-native';

import { Colors } from '@/constants/theme';

import { Icon, type IconName } from './Icon';

/** A round 40 px icon button (44 px to touch). `label` is what a screen reader says. */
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tone === 'raised' && styles.raised,
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.4 },
      ]}>
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  raised: { backgroundColor: Colors.raised, borderWidth: 1, borderColor: Colors.line },
});
