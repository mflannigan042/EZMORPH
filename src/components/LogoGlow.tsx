import { Canvas, Fill, Shader, Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { isBusy } from '@/lib/busy';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { LOGO_GLOW_SKSL, STILL_TIME, flatGlow, glowUniforms } from './logoGlowShader';
import { Wordmark } from './ui';

/** Drawings a second. Plenty for slow lines, and half the work of every frame. */
const FPS = 30;

let effect: SkRuntimeEffect | null | undefined;
/** Built on first use: on web, CanvasKit is not loaded when this module is imported. Null if the device can't draw it. */
const glowEffect = () => (effect === undefined ? (effect = Skia.RuntimeEffect.Make(LOGO_GLOW_SKSL)) : effect);

/** The moving lines. With reduced motion they stand still. */
function Lines({ width, height, logo }: { width: number; height: number; logo: number }) {
  const reduced = useReducedMotion();
  const [time, setTime] = useState(STILL_TIME);
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    let last = 0;
    let gone = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 1000 / FPS - 2 || isBusy()) return;
      // Goes on from where it stopped, without a jump after a rest.
      gone += Math.min(now - last, 100) / 1000;
      last = now;
      setTime(STILL_TIME + gone);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced]);
  const source = glowEffect();
  if (!source) return null;
  return (
    <Canvas style={{ width, height }}>
      <Fill>
        <Shader source={source} uniforms={glowUniforms(width, height, reduced ? STILL_TIME : time, logo)} />
      </Fill>
    </Canvas>
  );
}

/**
 * The EZMorph logo with thin lines of light spreading out behind it. The light is decoration and
 * takes no touches. It runs only while its screen is the one in view, and rests while something is being pressed or moved. It is as big as the window has room for, up to `most`;
 * `flat` is the low, wide one for page headings and the side rail.
 */
export function GlowLogo({ size = 24, most = 240, flat = false }: { size?: number; most?: number; flat?: boolean }) {
  const { height: tall } = useWindowDimensions();
  const round = Math.round(Math.min(most, Math.max(130, tall * 0.25)));
  const { width, height } = flat ? flatGlow(size) : { width: round, height: round };
  const [inView, setInView] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setInView(true);
      return () => setInView(false);
    }, []),
  );
  return (
    <View style={[styles.box, { width, height }]}>
      <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        {inView ? <Lines width={width} height={height} logo={size} /> : null}
      </View>
      <Wordmark size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
});
