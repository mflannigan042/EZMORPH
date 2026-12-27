import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { isLocked, isPremiumTool, type ToolId } from '@/features/editor/tools';
import { useSession } from '@/lib/session';

import { selectionGlow } from '../gradient';
import { pressedProps } from '../a11y';
import { Icon } from '../Icon';
import { GlowOverlay } from '../GlowOverlay';
import { HoverPressable } from '../HoverPressable';
import { PremiumMark, premiumLabel } from '../PremiumMark';
import '../focusRing';
import { TOOLS } from './nav';

/** Phone tool strip: icon over label, scrolls sideways. */
export function ToolDock({ value, onChange }: { value: ToolId; onChange: (id: ToolId) => void }) {
  const { isPaid } = useSession();
  return (
    <View style={styles.dock}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {TOOLS.map((t) => {
          const on = t.id === value;
          const premium = isPremiumTool(t.id);
          const locked = isLocked(t.id, isPaid);
          return (
            <HoverPressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={premiumLabel(t.label, premium, locked)}
              disabled={locked}
              hoverGlowRadius={!on ? Radius.md : undefined}
              {...pressedProps(on)}
              onPress={() => onChange(t.id)}
              style={[styles.item, on && styles.itemOn]}>
              {({ pressed }) => (
                <>
                  {pressed && !on ? <GlowOverlay radius={Radius.md} /> : null}
                  <View style={locked && styles.locked}>
                    <Icon name={t.icon} size={22} color={on ? Colors.cream : Colors.muted} />
                  </View>
                  {premium ? <PremiumMark locked={locked} size={12} corners /> : null}
                  <Text numberOfLines={1} style={[styles.label, { color: on ? Colors.cream : locked ? Colors.control : Colors.muted }]}>
                    {t.label}
                  </Text>
                  {on ? <View style={styles.underline} /> : null}
                </>
              )}
            </HoverPressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { backgroundColor: Colors.panel, borderTopWidth: 1, borderTopColor: Colors.line },
  row: { paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs, gap: Spacing.xs },
  item: {
    minWidth: 72,
    minHeight: 52,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  itemOn: { ...selectionGlow, backgroundColor: Colors.panel },
  label: { ...Type.small, fontSize: 12 },
  locked: { opacity: 0.5 },
  underline: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    bottom: 2,
    height: 2,
    borderRadius: 2,
    backgroundImage: `linear-gradient(to right, transparent, ${Colors.glowSoft}, transparent)`,
  },
});
