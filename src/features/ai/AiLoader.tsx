import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { LoaderColors, Spacing } from '@/constants/theme';
import { useReducedMotion } from '@/lib/useReducedMotion';

const SIZE = 180;
const MIN_SIZE = 130;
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
 * Sits on the photo in the preview while an AI tool works on it: a glowing ring turning around a word whose
 * letters light up in turn. Only the ring is drawn, the photo stays in view, and it takes no touches.
 * `box` is the preview it is centred on. Keep `text` to about 12 letters so it fits the ring.
 */
export function AiLoader({ box, text = 'Generating' }: { box: { w: number; h: number }; text?: string }) {
  const reduced = useReducedMotion();
  const [spin] = useState(() => new Animated.Value(0));
  const [clock] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const cycle = (value: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }),
      );
    const run = Animated.parallel([cycle(spin, SPIN_MS), cycle(clock, LETTER_MS)]);
    run.start();
    return () => run.stop();
  }, [reduced, spin, clock]);

  const size = Math.max(MIN_SIZE, Math.min(SIZE, box.w - Spacing.lg, box.h - Spacing.lg));
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View pointerEvents="none" role="progressbar" aria-label={`${text} your photo`} style={[StyleSheet.absoluteFill, styles.center]}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  // The faint dark disc keeps the word readable on a bright photo.
  ring: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: LoaderColors.disc },
  // Two looks of the same ring; the bright one fades in and out as it turns. Animating the shadow itself is slow.
  glow: {
    boxShadow: `inset 0px 6px 12px 0px ${LoaderColors.sky}, inset 0px 12px 18px 0px ${LoaderColors.blue}, inset 0px 36px 36px 0px ${LoaderColors.navy}, ${HALO}`,
  },
  glowBright: {
    boxShadow: `inset 0px 6px 12px 0px ${LoaderColors.blueSoft}, inset 0px 12px 6px 0px ${LoaderColors.skyDeep}, inset 0px 24px 36px 0px ${LoaderColors.blue}, ${HALO}`,
  },
  letter: { color: LoaderColors.letter, fontSize: 18, fontWeight: '600' },
});
