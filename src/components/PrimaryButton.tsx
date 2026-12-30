import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { Colors, Radius, Spacing } from '@/constants/theme';

import { emberGradient } from './gradient';
import { HoverPressable } from './HoverPressable';
import { Icon, type IconName } from './Icon';
import { GlowOverlay } from './GlowOverlay';
import { steady } from './steady';

/** The one gradient button on a screen: the action that finishes the job (Save, Export, Run). */
function PrimaryButtonFace({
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
    <HoverPressable
      accessibilityRole="button"
      accessibilityHint={accessibilityHint}
      disabled={disabled}
      hoverGlowRadius={Radius.pill}
      onPress={onPress}
      style={({ pressed }) => [styles.button, emberGradient, pressed && { opacity: 0.88 }, disabled && { opacity: 0.45 }, style]}>
      {({ pressed }) => (
        <>
          {pressed ? <GlowOverlay radius={Radius.pill} /> : null}
          {icon ? <Icon name={icon} size={20} color={Colors.onEmber} /> : null}
          <Text style={styles.text}>{label}</Text>
        </>
      )}
    </HoverPressable>
  );
}

export const PrimaryButton = steady(PrimaryButtonFace);

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
    overflow: 'hidden',
  },
  text: { color: Colors.onEmber, fontSize: 17, fontWeight: '700' },
});
