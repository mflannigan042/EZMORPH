import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

import { emberGradient } from './gradient';
import { Icon, type IconName } from './Icon';

/** The one gradient button on a screen: the action that finishes the job (Save, Export, Run). */
export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
  style,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, emberGradient, pressed && { opacity: 0.88 }, disabled && { opacity: 0.45 }, style]}>
      {icon ? <Icon name={icon} size={20} color={Colors.onEmber} /> : null}
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.cream,
    boxShadow: '0 0 18px rgba(196,208,220,0.72)',
    shadowColor: Colors.glow,
    shadowOpacity: 0.72,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  text: { color: Colors.onEmber, fontSize: 16, fontWeight: '700' },
});
