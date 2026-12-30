import { StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Type } from '@/constants/theme';

import './focusRing';
import { Icon, type IconName } from './Icon';
import { GlowOverlay } from './GlowOverlay';
import { HoverPressable } from './HoverPressable';
import { useLayoutMode } from './layout/useLayoutMode';
import { steady } from './steady';

/**
 * A round 40 px icon button inside a 44 px touch area (react-native-web ignores hitSlop, so the
 * area is real size). `label` is what a screen reader says; `disabled` sets aria-disabled on web.
 */
function IconButtonFace({
  icon,
  label,
  onPress,
  disabled,
  tone = 'raised',
  caption,
  big = !!caption,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'raised' | 'ghost';
  /** A short word shown under the icon. */
  caption?: string;
  /** Bigger, for the buttons over and around the preview. Every button with a caption is. */
  big?: boolean;
}) {
  const mode = useLayoutMode();
  // A phone's title has to fit between them.
  const size = big ? (mode === 'phone' ? 48 : 54) : 40;
  return (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hoverGlowRadius={big ? Radius.md : 20}
      onPress={onPress}
      style={({ pressed }) => [styles.target, big && { width: size + 4, height: size + 4 }, caption ? [styles.captioned, { minWidth: size + 4 }] : null, pressed && { opacity: 0.8 }, disabled && { opacity: 0.4 }]}>
      {({ pressed }) => (
        <>
          <View style={[styles.button, { width: size, height: size, borderRadius: size / 2 }, tone === 'raised' && styles.raised]}>
            {pressed ? <GlowOverlay radius={size / 2} /> : null}
            <Icon name={icon} size={big ? 26 : 20} />
          </View>
          {caption ? <Text style={styles.caption}>{caption}</Text> : null}
        </>
      )}
    </HoverPressable>
  );
}

export const IconButton = steady(IconButtonFace);

const styles = StyleSheet.create({
  target: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  captioned: { width: 'auto', height: 'auto' },
  caption: { ...Type.button, fontSize: 16 },
  button: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  raised: { backgroundColor: Colors.raised, borderWidth: 1, borderColor: Colors.line },
});
