import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { readLocal, writeLocal } from '@/lib/storage';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { MAX_PHOTOS, MIN_PHOTOS } from './layouts';

const SEEN_KEY = 'ezmorph.collage.guide';
const MOVED_KEY = 'ezmorph.collage.moved';

export const guideSeen = (): boolean => readLocal(SEEN_KEY) !== null;
export const markGuideSeen = (): void => writeLocal(SEEN_KEY, '1');
/** Whether this person has ever moved a photo by holding it, so the reminder on the preview can go. */
export const hasMovedPhoto = (): boolean => readLocal(MOVED_KEY) !== null;
export const markPhotoMoved = (): void => writeLocal(MOVED_KEY, '1');

const LOOP_MS = 3600;
/** The moment shown when nothing may move: the photo lifted, or the one behind brought forward. */
const STILL = 0.55;
const W = 264;
const H = 176;

/** Small made-up photos: a sky, a sun or moon, and a hill. Part of the drawing, so not theme colors. */
const SCENES = {
  dusk: { sky: '#F08A4B', sun: '#FFE08A', hill: '#7A2E4D' },
  sea: { sky: '#4FB3E8', sun: '#FFFFFF', hill: '#1C5C94' },
  wood: { sky: '#A9D86E', sun: '#FFF3B0', hill: '#2E7D4F' },
} as const;

function Scene({ look }: { look: keyof typeof SCENES }) {
  const c = SCENES[look];
  return (
    <View style={[styles.scene, { backgroundColor: c.sky }]}>
      <View style={[styles.sun, { backgroundColor: c.sun }]} />
      <View style={[styles.hill, { backgroundColor: c.hill }]} />
    </View>
  );
}

/** A finger on the glass: a dot with a ring that grows while it holds. `t` runs 0..1 over one round. */
function Finger({ t, from, to }: { t: Animated.Value; from: { x: number; y: number }; to: { x: number; y: number } }) {
  const move = (a: number, b: number) => t.interpolate({ inputRange: [0, 0.38, 0.6, 1], outputRange: [a, a, b, b] });
  return (
    <Animated.View
      style={[
        styles.finger,
        { opacity: t.interpolate({ inputRange: [0, 0.08, 0.84, 0.92, 1], outputRange: [0, 1, 1, 0, 0] }), transform: [{ translateX: move(from.x, to.x) }, { translateY: move(from.y, to.y) }] },
      ]}>
      <Animated.View
        style={[
          styles.ring,
          { opacity: t.interpolate({ inputRange: [0, 0.12, 0.34, 0.4, 1], outputRange: [0, 0.9, 0.9, 0.35, 0.35] }), transform: [{ scale: t.interpolate({ inputRange: [0, 0.12, 0.34, 1], outputRange: [0.4, 0.4, 1, 1] }) }] },
        ]}
      />
      <View style={styles.dot} />
    </Animated.View>
  );
}

const tile = (left: number, top: number, width: number, height: number): ViewStyle => ({ position: 'absolute', left, top, width, height });

/** Photos drop into their places one after another. */
function ChooseArt({ t }: { t: Animated.Value }) {
  const pop = (at: number) => ({
    opacity: t.interpolate({ inputRange: [0, at, at + 0.08, 0.94, 1], outputRange: [0, 0, 1, 1, 0] }),
    transform: [{ scale: t.interpolate({ inputRange: [0, at, at + 0.12, 1], outputRange: [0.7, 0.7, 1, 1] }) }],
  });
  const places = [tile(8, 8, 120, 160), tile(136, 8, 120, 76), tile(136, 92, 120, 76)];
  return (
    <>
      {places.map((p, i) => (
        <View key={i} style={[p, styles.empty]} />
      ))}
      {(['dusk', 'sea', 'wood'] as const).map((look, i) => (
        <Animated.View key={look} style={[places[i], pop(0.08 + i * 0.16)]}>
          <Scene look={look} />
        </Animated.View>
      ))}
    </>
  );
}

/** A finger holds a photo, which lifts and goes where the finger goes. */
function MoveArt({ t }: { t: Animated.Value }) {
  const go = (to: number) => t.interpolate({ inputRange: [0, 0.38, 0.6, 0.94, 1], outputRange: [0, 0, to, to, 0] });
  return (
    <>
      <View style={tile(8, 8, 120, 160)}>
        <Scene look="dusk" />
      </View>
      <View style={tile(136, 92, 120, 76)}>
        <Scene look="wood" />
      </View>
      <View style={[tile(136, 8, 120, 76), styles.empty]} />
      <Animated.View style={[tile(136, 8, 120, 76), { transform: [{ translateX: go(-72) }, { translateY: go(44) }, { scale: t.interpolate({ inputRange: [0, 0.3, 0.38, 0.8, 0.86, 1], outputRange: [1, 1, 1.08, 1.08, 1, 1] }) }] }]}>
        <Scene look="sea" />
        <Animated.View style={[styles.lifted, { opacity: t.interpolate({ inputRange: [0, 0.3, 0.38, 0.86, 0.92, 1], outputRange: [0, 0, 1, 1, 0, 0] }) }]} />
      </Animated.View>
      <Finger t={t} from={{ x: 196, y: 46 }} to={{ x: 124, y: 90 }} />
    </>
  );
}

/** The photo behind comes to the front when In front is pressed. */
function LayerArt({ t }: { t: Animated.Value }) {
  const front = t.interpolate({ inputRange: [0, 0.4, 0.46, 0.94, 1], outputRange: [0, 0, 1, 1, 0] });
  const back = tile(28, 14, 128, 100);
  return (
    <>
      <View style={back}>
        <Scene look="dusk" />
      </View>
      <View style={tile(108, 40, 128, 100)}>
        <Scene look="sea" />
      </View>
      <Animated.View style={[back, { opacity: front }]}>
        <Scene look="dusk" />
        <View style={styles.lifted} />
      </Animated.View>
      <View style={styles.bar}>
        <Icon name="moveBackward" size={20} />
        <Animated.View style={{ transform: [{ scale: t.interpolate({ inputRange: [0, 0.32, 0.4, 0.5, 1], outputRange: [1, 1, 1.35, 1, 1] }) }] }}>
          <Icon name="moveForward" size={20} />
        </Animated.View>
      </View>
    </>
  );
}

const STEPS: { title: string; body: string; art: (p: { t: Animated.Value }) => ReactNode }[] = [
  { title: 'Choose your photos', body: `Pick as many as you like, from ${MIN_PHOTOS} to ${MAX_PHOTOS}. Then choose a layout.`, art: ChooseArt },
  { title: 'Press and hold to move', body: 'Hold a photo until it lifts, then drag it anywhere. A quick drag slides the picture inside its frame.', art: MoveArt },
  { title: 'Put photos in front or behind', body: 'Photos can overlap. Tap one, then use Behind and In front to change which is on top.', art: LayerArt },
];

/** Three short steps on how a collage works. Shown the first time Collage is opened, and from its Help button. */
export function CollageGuide({ onClose }: { onClose: () => void }) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [t] = useState(() => new Animated.Value(STILL));
  useEffect(() => {
    if (reduced) {
      t.setValue(STILL);
      return;
    }
    t.setValue(0);
    const run = Animated.loop(Animated.timing(t, { toValue: 1, duration: LOOP_MS, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }));
    run.start();
    return () => run.stop();
  }, [reduced, step, t]);
  const { title, body, art: Art } = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={styles.screen}>
        <View role="dialog" aria-modal aria-label="How collages work" style={styles.card}>
          <View style={styles.stage} aria-hidden importantForAccessibility="no-hide-descendants">
            <Art t={t} />
          </View>
          <View aria-live="polite" style={styles.words}>
            <Text style={styles.count}>{`${step + 1} of ${STEPS.length}`}</Text>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <Text style={styles.body}>{body}</Text>
          </View>
          <View style={styles.buttons}>
            <Button label={step ? 'Back' : 'Skip'} variant="ghost" onPress={() => (step ? setStep(step - 1) : onClose())} style={styles.button} />
            <Button label={last ? 'Got it' : 'Next'} onPress={() => (last ? onClose() : setStep(step + 1))} style={styles.button} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.lg, backgroundColor: Colors.scrim },
  card: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.xl,
    borderRadius: Radius.sheet,
    borderWidth: 1,
    borderColor: Colors.edge,
    backgroundColor: Colors.panel,
  },
  stage: { width: W, height: H, borderRadius: Radius.md, backgroundColor: Colors.white, overflow: 'hidden' },
  scene: { flex: 1, borderRadius: 6, overflow: 'hidden' },
  sun: { position: 'absolute', right: '18%', top: '14%', width: 22, height: 22, borderRadius: 11 },
  hill: { position: 'absolute', left: '-20%', right: '-20%', bottom: '-45%', height: '85%', borderRadius: 999 },
  empty: { borderRadius: 6, borderWidth: 2, borderStyle: 'dashed', borderColor: Colors.control, backgroundColor: Colors.emberStart },
  lifted: { ...StyleSheet.absoluteFill, borderRadius: 6, borderWidth: 3, borderColor: Colors.chipOn },
  finger: { position: 'absolute', left: -26, top: -26, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: Colors.ink, backgroundColor: Colors.glowSoft },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.white, borderWidth: 3, borderColor: Colors.ink },
  bar: {
    position: 'absolute',
    bottom: 6,
    left: (W - 92) / 2,
    width: 92,
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    borderRadius: Radius.pill,
    backgroundColor: Colors.panel,
  },
  words: { alignItems: 'center', gap: Spacing.sm, minHeight: 148 },
  count: { ...Type.small, color: Colors.muted, fontWeight: '700' },
  title: { ...Type.title, color: Colors.white, textAlign: 'center' },
  body: { ...Type.body, color: Colors.cream, textAlign: 'center', lineHeight: 25 },
  buttons: { flexDirection: 'row', gap: Spacing.sm, alignSelf: 'stretch' },
  button: { flex: 1, paddingHorizontal: Spacing.sm },
});
