import { Canvas, Fill, Shader, Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import { isBusy } from '@/lib/busy';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { LOGO_GLOW_SKSL, STILL_TIME, glowClock, glowUniforms } from './logoGlowShader';

let effect: SkRuntimeEffect | null | undefined;
/** Built on first use. Null if the device can't draw it. */
const glowEffect = () => (effect === undefined ? (effect = Skia.RuntimeEffect.Make(LOGO_GLOW_SKSL)) : effect);

/** The moving lines behind the logo, on phones. With reduced motion they stand still. The web has its own, GlowLines.web.tsx. */
export function GlowLines({ width, height, logo }: { width: number; height: number; logo: number }) {
  const reduced = useReducedMotion();
  const [time, setTime] = useState(STILL_TIME);
  useEffect(() => {
    if (reduced) return;
    const clock = glowClock(isBusy);
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const next = clock(now);
      if (next !== null) setTime(next);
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
