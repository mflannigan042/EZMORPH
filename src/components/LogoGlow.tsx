import { Canvas, Fill, Shader, Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';

import { LOGO_GLOW_SKSL, STILL_TIME, glowUniforms } from './logoGlowShader';
import { Wordmark } from './ui';

/** Drawings a second. Plenty for slow lines, and half the work of every frame. */
const FPS = 30;

let effect: SkRuntimeEffect | null | undefined;
/** Built on first use: on web, CanvasKit is not loaded when this module is imported. Null if the device can't draw it. */
const glowEffect = () => (effect === undefined ? (effect = Skia.RuntimeEffect.Make(LOGO_GLOW_SKSL)) : effect);

/** The moving lines. With reduced motion they stand still. */
function Lines({ size, logo }: { size: number; logo: number }) {
  const reduced = useReducedMotion();
  const [time, setTime] = useState(STILL_TIME);
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    let first = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!first) first = now;
      if (now - last < 1000 / FPS - 2) return;
      last = now;
      setTime(STILL_TIME + (now - first) / 1000);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reduced]);
  const source = glowEffect();
  if (!source) return null;
  return (
    <Canvas style={{ width: size, height: size }}>
      <Fill>
        <Shader source={source} uniforms={glowUniforms(size, reduced ? STILL_TIME : time, logo)} />
      </Fill>
    </Canvas>
  );
}

/**
 * The EZMorph logo with thin lines of light spreading out behind it. The light is decoration and
 * takes no touches. It runs only while its screen is the one in view. It is as big as the window has room for, up to `most`.
 * Not for the editor's side rail, where it would take work away from the photo.
 */
export function GlowLogo({ size = 24, most = 240 }: { size?: number; most?: number }) {
  const { height } = useWindowDimensions();
  const glow = Math.round(Math.min(most, Math.max(130, height * 0.25)));
  const [inView, setInView] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setInView(true);
      return () => setInView(false);
    }, []),
  );
  return (
    <View style={[styles.box, { width: glow, height: glow }]}>
      <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        {inView ? <Lines size={glow} logo={size} /> : null}
      </View>
      <Wordmark size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
});
