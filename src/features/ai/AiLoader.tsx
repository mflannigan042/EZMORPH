import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Platform, StyleSheet, Text, View } from 'react-native';

import { loaderGradient } from '@/components/gradient';
import { Button } from '@/components/ui';
import { LoaderColors, Spacing, Type } from '@/constants/theme';
import { useReducedMotion } from '@/lib/useReducedMotion';

const SPIN_MS = 5000;
const LETTER_MS = 3000;
/** How much later each letter lights up than the one before it, as a share of one cycle. */
const LETTER_STEP = 100 / LETTER_MS;
/** The dimmest a letter gets. Any lower and the word is hard to read. */
const DIM = 0.55;
const HALO = `0px 0px 3px 1.2px ${LoaderColors.haloSky}, 0px 0px 6px 1.8px ${LoaderColors.haloBlue}`;

/** One letter's brightness and size over a cycle: lights up, settles, fades, `index` steps after the first. */
function letterStyle(clock: Animated.Value, index: number) {
  const d = 0.005 + index * LETTER_STEP;
  const seam = DIM + (0.75 - DIM) * (d / 0.6); // where the fade is when the cycle starts again
  const inputRange = [0, d, d + 0.2, d + 0.4, 1];
  return {
    opacity: clock.interpolate({ inputRange, outputRange: [seam, DIM, 1, 0.75, seam] }),
    transform: [{ scale: clock.interpolate({ inputRange, outputRange: [1, 1, 1.15, 1, 1] }) }],
  };
}

/**
 * Covers the screen while an AI tool works on a photo: a glowing ring turning around a word whose letters
 * light up in turn. An edit can take over a minute, so it can be hidden (button, Escape or Android's Back);
 * the edit carries on. Mount it only while the work runs. Keep `text` to about 12 letters so it fits the ring.
 */
export function AiLoader({ size = 180, text = 'Generating' }: { size?: number; text?: string }) {
  const reduced = useReducedMotion();
  const [hidden, setHidden] = useState(false);
  const [spin] = useState(() => new Animated.Value(0));
  const [clock] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced || hidden) return;
    const cycle = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }),
      );
    const run = Animated.parallel([cycle(spin, SPIN_MS), cycle(clock, LETTER_MS)]);
    run.start();
    return () => run.stop();
  }, [reduced, hidden, spin, clock]);

  if (hidden) return null;
  const hide = () => setHidden(true);
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={hide}>
      <View role="dialog" aria-modal aria-label={`${text} your photo`} style={[styles.screen, loaderGradient]}>
        <View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.ring, round]}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['90deg', '450deg'] }) }] },
            ]}>
            <View style={[StyleSheet.absoluteFill, round, styles.glow]} />
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                round,
                styles.glowBright,
                { opacity: spin.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] }) },
              ]}
            />
          </Animated.View>
          {text.split('').map((letter, i) => (
            <Animated.Text key={i} maxFontSizeMultiplier={1.2} style={[styles.letter, !reduced && letterStyle(clock, i)]}>
              {letter}
            </Animated.Text>
          ))}
        </View>
        <Text accessibilityLiveRegion="polite" style={styles.note}>
          This can take a minute.
        </Text>
        <Button label="Hide" variant="ghost" onPress={hide} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.lg, padding: Spacing.xl },
  ring: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm },
  // Two looks of the same ring; the bright one fades in and out as it turns. Animating the shadow itself is slow.
  glow: {
    boxShadow: `inset 0px 6px 12px 0px ${LoaderColors.sky}, inset 0px 12px 18px 0px ${LoaderColors.blue}, inset 0px 36px 36px 0px ${LoaderColors.navy}, ${HALO}`,
  },
  glowBright: {
    boxShadow: `inset 0px 6px 12px 0px ${LoaderColors.blueSoft}, inset 0px 12px 6px 0px ${LoaderColors.skyDeep}, inset 0px 24px 36px 0px ${LoaderColors.blue}, ${HALO}`,
  },
  letter: { color: LoaderColors.letter, fontSize: 18, fontWeight: '500' },
  note: { ...Type.body, color: LoaderColors.letter, textAlign: 'center' },
});
