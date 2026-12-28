import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { GlowOverlay } from '@/components/GlowOverlay';
import { HoverPressable } from '@/components/HoverPressable';
import { PremiumMark, premiumLabel } from '@/components/PremiumMark';
import '@/components/focusRing';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';

/** A shortcut card. `hint` shows on desktop; a phone's four-across grid has room for the name only. */
export function ToolTile({
  icon,
  label,
  hint,
  onPress,
  disabled,
  premium = false,
  locked = false,
}: {
  icon: IconName;
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  /** Needs a paid plan: shows a star. `locked` adds a padlock; its press should explain, not open the tool. */
  premium?: boolean;
  locked?: boolean;
}) {
  return (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel={premiumLabel(hint ? `${label}. ${hint}` : label, premium, locked)}
      disabled={disabled}
      hoverGlowRadius={Radius.tile}
      onPress={onPress}
      style={[styles.tile, hint ? styles.tileWide : null, disabled && { opacity: 0.5 }]}>
      {({ pressed }) => (
        <>
          {pressed ? <GlowOverlay radius={Radius.tile} /> : null}
          <View style={locked && styles.locked}>
            <Icon name={icon} size={hint ? 26 : 24} color={Colors.cream} />
          </View>
          {premium ? <PremiumMark locked={locked} size={hint ? 18 : 14} corners={!hint} style={hint ? styles.markWide : undefined} /> : null}
          <Text style={[styles.label, !hint && styles.labelCentered, locked && styles.labelLocked]}>{label}</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </>
      )}
    </HoverPressable>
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
    overflow: 'hidden',
  },
  tileWide: { alignItems: 'flex-start', justifyContent: 'flex-start', padding: Spacing.lg, gap: Spacing.sm, minHeight: 124 },
  label: { ...Type.small, fontSize: 16, color: Colors.cream },
  locked: { opacity: 0.5 },
  labelLocked: { color: Colors.muted },
  markWide: { position: 'absolute', top: Spacing.lg, right: Spacing.lg },
  // A long name wraps to a second line in a narrow tile instead of being cut.
  labelCentered: { textAlign: 'center' },
  hint: { ...Type.small, fontWeight: '400', color: Colors.muted },
});
