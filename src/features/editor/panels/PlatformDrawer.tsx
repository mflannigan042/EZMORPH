import { useEffect, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { HoverPressable } from '@/components/HoverPressable';
import { IconButton } from '@/components/IconButton';
import { OTHER_PLATFORMS, sizesIn, type SizeGroup } from '@/constants/presets';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { useEditor } from '@/features/editor/EditorContext';
import { useReducedMotion } from '@/lib/useReducedMotion';

const SLIDE_MS = 650;
const FADE_MS = 250;
const EASING = Easing.inOut(Easing.quad);
const NATIVE = Platform.OS !== 'web';
const COUNT = OTHER_PLATFORMS.reduce((n, c) => n + c.groups.length, 0);

/**
 * The platforms behind "More": a panel that slides in from the right over the editor's side panel,
 * three quarters of its height and slightly see-through. The list fades in once the panel has arrived,
 * and fades out before it leaves. `onClosed` runs after it has gone.
 */
export function PlatformDrawer({ onClosed }: { onClosed: () => void }) {
  const { sizeGroup, choosePlatform } = useEditor();
  const reduced = useReducedMotion();
  const [slide] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(0));
  const [width, setWidth] = useState(0);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const move = (value: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(value, { toValue, duration: reduced ? 0 : duration, easing: EASING, useNativeDriver: NATIVE });
    const run = closing
      ? Animated.sequence([move(fade, 0, FADE_MS), move(slide, 0, SLIDE_MS)])
      : Animated.sequence([move(slide, 1, SLIDE_MS), move(fade, 1, FADE_MS)]);
    run.start(({ finished }) => {
      if (finished && closing) onClosed();
    });
    return () => run.stop();
  }, [closing, reduced, slide, fade, onClosed]);

  // Android's back button and the Escape key close the drawer, not the editor.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setClosing(true);
      return true;
    });
    if (Platform.OS !== 'web') return () => back.remove();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setClosing(true);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      back.remove();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const pick = (group: SizeGroup) => {
    choosePlatform(group);
    setClosing(true);
  };

  return (
    <View style={styles.root} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, { opacity: slide }]}>
        <Pressable accessibilityLabel="Close more platforms" style={StyleSheet.absoluteFill} onPress={() => setClosing(true)} />
      </Animated.View>
      <Animated.View
        role="dialog"
        aria-modal
        aria-label="More platforms"
        style={[
          styles.drawer,
          { opacity: width ? 1 : 0, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [width, 0] }) }] },
        ]}>
        <Animated.View style={[styles.content, { opacity: fade }]}>
          <View style={styles.head}>
            <IconButton icon="close" label="Close" onPress={() => setClosing(true)} />
            <Text accessibilityRole="header" style={styles.title}>
              More platforms
            </Text>
            <Text style={styles.count}>{COUNT}</Text>
          </View>
          <View style={styles.rule} />
          <ScrollView contentContainerStyle={styles.list}>
            {OTHER_PLATFORMS.map((c) => (
              <View key={c.id} style={styles.section}>
                <Text style={styles.sectionName}>{c.label}</Text>
                <View style={styles.grid}>
                  {c.groups.map((g) => (
                    <HoverPressable
                      key={g}
                      accessibilityRole="button"
                      accessibilityLabel={`${g}, ${sizesIn(g).length} sizes`}
                      hoverGlowRadius={Radius.tile}
                      onPress={() => pick(g)}
                      style={[styles.tile, g === sizeGroup && styles.tileOn]}>
                      <Text style={styles.tileName}>{g}</Text>
                      <Text style={styles.tileCount}>
                        {sizesIn(g).length} {sizesIn(g).length === 1 ? 'size' : 'sizes'}
                      </Text>
                    </HoverPressable>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center', alignItems: 'flex-end', overflow: 'hidden' },
  shade: { backgroundColor: Colors.veilShade },
  drawer: {
    width: '94%',
    height: '75%',
    backgroundColor: Colors.veil,
    borderWidth: 1,
    borderRightWidth: 0,
    borderColor: Colors.edge,
    borderTopLeftRadius: Radius.sheet,
    borderBottomLeftRadius: Radius.sheet,
  },
  content: { flex: 1, padding: Spacing.lg, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  title: { ...Type.title, fontSize: 18, flex: 1, color: Colors.cream },
  count: { ...Type.small, color: Colors.muted, fontVariant: ['tabular-nums'] },
  rule: { height: 1, backgroundColor: Colors.edge },
  list: { gap: Spacing.lg, paddingBottom: Spacing.sm },
  section: { gap: Spacing.sm },
  sectionName: { ...Type.label, color: Colors.muted, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.raised,
  },
  tileOn: { borderColor: Colors.chipOn },
  tileName: { color: Colors.cream, fontSize: 13, fontWeight: '700' },
  tileCount: { color: Colors.muted, fontSize: 12 },
});
