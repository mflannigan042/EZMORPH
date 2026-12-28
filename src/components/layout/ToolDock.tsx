import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { isLocked, isPremiumTool, type ToolId } from '@/features/editor/tools';
import { useSession } from '@/lib/session';

import { selectionGlow } from '../gradient';
import { pressedProps } from '../a11y';
import { Icon } from '../Icon';
import { IconButton } from '../IconButton';
import { GlowOverlay } from '../GlowOverlay';
import { HoverPressable } from '../HoverPressable';
import { usePremiumPrompt } from '../PremiumPrompt';
import { PremiumMark, premiumLabel } from '../PremiumMark';
import '../focusRing';
import { TOOLS } from './nav';

/** Phone tool strip: icon over label, scrolls sideways. The arrows show there are more tools and turn to them. */
export function ToolDock({ value, onChange }: { value: ToolId; onChange: (id: ToolId) => void }) {
  const { isPaid } = useSession();
  const askForPlan = usePremiumPrompt();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [x, setX] = useState(0);
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const shown = useRef<ToolId | null>(null);
  const end = Math.max(0, content - view);
  const more = { left: x > 2, right: x < end - 2 };
  // One tool of the last page stays in sight, so people keep their place.
  const turn = (direction: 1 | -1) => list.current?.scrollTo({ x: Math.min(end, Math.max(0, x + direction * (view - 72))), animated: true });
  return (
    <View style={styles.dock}>
      <View style={styles.previous}>
        <IconButton icon="next" label="Previous tools" disabled={!more.left} onPress={() => turn(-1)} />
      </View>
      <ScrollView
        ref={list}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.list}
        contentContainerStyle={styles.row}
        scrollEventThrottle={16}
        onLayout={(e) => setView(e.nativeEvent.layout.width)}
        onContentSizeChange={(w) => setContent(w)}
        onScroll={(e) => setX(e.nativeEvent.contentOffset.x)}>
        {TOOLS.map((t) => {
          const on = t.id === value;
          const premium = isPremiumTool(t.id);
          const locked = isLocked(t.id, isPaid);
          return (
            <HoverPressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={premiumLabel(t.label, premium, locked)}
              hoverGlowRadius={!on ? Radius.md : undefined}
              {...pressedProps(on)}
              onPress={() => (locked ? askForPlan(t.id) : onChange(t.id))}
              onLayout={(e) => {
                // Opened on a tool further along: bring it into sight, once.
                if (!on || shown.current) return;
                shown.current = t.id;
                list.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 72), animated: false });
              }}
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
      <IconButton icon="next" label="More tools" disabled={!more.right} onPress={() => turn(1)} />
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2, backgroundColor: Colors.panel, borderTopWidth: 1, borderTopColor: Colors.line },
  list: { flex: 1 },
  previous: { transform: [{ rotate: '180deg' }] },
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
