import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Colors, GlassColors, Radius, Type } from '@/constants/theme';
import { isLocked, isPremiumTool, type ToolId } from '@/features/editor/tools';
import { useSession } from '@/lib/session';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { glassGradient } from '../gradient';
import { pressedProps } from '../a11y';
import { Icon } from '../Icon';
import { IconButton } from '../IconButton';
import { GlowOverlay } from '../GlowOverlay';
import { HoverPressable } from '../HoverPressable';
import { usePremiumPrompt } from '../PremiumPrompt';
import { PremiumMark, premiumLabel } from '../PremiumMark';
import '../focusRing';
import { EDGE, ITEM_W, itemLeft, scrollToShow, stripWidth } from './dockLens';
import { TOOLS } from './nav';
import { steady } from '../steady';

/** The glass's spring: it runs a little past the tool and settles back in about half a second. */
const SPRING = { stiffness: 124, damping: 12, mass: 1 };
const native = Platform.OS !== 'web';

/** The piece of glass behind the chosen tool. It slides there, stretching a little on the way. */
function Lens({ index }: { index: number }) {
  const reduced = useReducedMotion();
  const [x] = useState(() => new Animated.Value(itemLeft(index)));
  const [stretch] = useState(() => new Animated.Value(0));
  const at = useRef(index);
  useEffect(() => {
    if (at.current === index) return;
    at.current = index;
    if (reduced) {
      x.setValue(itemLeft(index));
      return;
    }
    const run = Animated.parallel([
      Animated.spring(x, { toValue: itemLeft(index), ...SPRING, useNativeDriver: native }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.spring(stretch, { toValue: 0, stiffness: 190, damping: 13, mass: 1, useNativeDriver: native }),
      ]),
    ]);
    run.start();
    return () => run.stop();
  }, [index, reduced, x, stretch]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.lens,
        glassGradient,
        {
          transform: [
            { translateX: x },
            { scaleX: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
            { scaleY: stretch.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) },
          ],
        },
      ]}
    />
  );
}

/** What the chosen tool does as the glass reaches it: its icon and name rise a little. */
function Lift({ on, children }: { on: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [up] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(up, { toValue: on ? 1 : 0, duration: reduced ? 0 : 280, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    run.start();
    return () => run.stop();
  }, [on, reduced, up]);
  return (
    <Animated.View
      style={[
        styles.content,
        {
          transform: [
            { translateY: up.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }) },
            { scale: up.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) },
          ],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

/**
 * Phone tool strip: icon over label, scrolls sideways, with a piece of glass that slides to the chosen tool. The arrows
 * show there are more tools and turn to them.
 */
function ToolDockFace({ value, onChange }: { value: ToolId; onChange: (id: ToolId) => void }) {
  const { isPaid } = useSession();
  const askForPlan = usePremiumPrompt();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const [x, setX] = useState(0);
  const [view, setView] = useState(0);
  const [content, setContent] = useState(0);
  const chosen = Math.max(0, TOOLS.findIndex((t) => t.id === value));
  // Bring the chosen tool, and the glass with it, into sight. At once when the strip first appears.
  const opened = useRef(false);
  const where = useRef(0);
  useEffect(() => {
    if (!view) return;
    const to = scrollToShow(chosen, where.current, view, TOOLS.length);
    if (to !== null) list.current?.scrollTo({ x: to, animated: opened.current });
    opened.current = true;
  }, [chosen, view]);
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
        onScroll={(e) => {
          where.current = e.nativeEvent.contentOffset.x;
          setX(where.current);
        }}>
        <View style={styles.well} />
        <Lens index={chosen} />
        {TOOLS.map((t) => {
          const on = t.id === value;
          const premium = isPremiumTool(t.id);
          const locked = isLocked(t.id, isPaid);
          return (
            <HoverPressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={premiumLabel(t.label, premium, locked)}
              hoverGlowRadius={!on ? Radius.pill : undefined}
              {...pressedProps(on)}
              onPress={() => (locked ? askForPlan(t.id === 'upscale' ? 'upscale' : 'ai') : onChange(t.id))}
              style={styles.item}>
              {({ pressed }) => (
                <>
                  {pressed && !on ? <GlowOverlay radius={Radius.pill} /> : null}
                  <Lift on={on}>
                    <View style={locked && styles.locked}>
                      {on ? <View style={styles.halo} /> : null}
                      <Icon name={t.icon} size={22} color={on ? Colors.white : Colors.muted} />
                    </View>
                    <Text numberOfLines={1} style={[styles.label, locked && styles.locked]}>
                      {t.label}
                    </Text>
                  </Lift>
                  {premium ? <PremiumMark locked={locked} size={12} corners /> : null}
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

export const ToolDock = steady(ToolDockFace);

const styles = StyleSheet.create({
  dock: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2, backgroundColor: Colors.panel, borderTopWidth: 1, borderTopColor: Colors.line },
  list: { flex: 1 },
  previous: { transform: [{ rotate: '180deg' }] },
  row: { height: 66, width: stripWidth(TOOLS.length), paddingHorizontal: EDGE, alignItems: 'center' },
  well: { position: 'absolute', left: 0, right: 0, top: 5, bottom: 5, borderRadius: 26, backgroundColor: GlassColors.well },
  // Taller than the strip it slides over, as a drop of glass would bulge. The insets are its shine and the blue it bends
  // light into at both sides.
  lens: {
    position: 'absolute',
    left: 0,
    top: 1,
    bottom: 1,
    width: ITEM_W,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GlassColors.rim,
    boxShadow: `inset 0px 2px 2px -1px ${GlassColors.shine}, inset 0px -2px 2px -1px ${GlassColors.rim}, inset 5px 0px 5px -4px ${GlassColors.bend}, inset -5px 0px 5px -4px ${GlassColors.bend}, 0px 4px 10px -2px ${GlassColors.shade}`,
  },
  item: { width: ITEM_W, height: 56, borderRadius: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', gap: 2 },
  halo: { position: 'absolute', left: 9, top: 9, width: 4, height: 4, borderRadius: 2, boxShadow: `0px 0px 14px 9px ${GlassColors.halo}` },
  label: { ...Type.small, fontSize: 15, fontWeight: '700', color: Colors.white },
  locked: { opacity: 0.7 },
});
