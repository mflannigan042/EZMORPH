import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { GlowLines } from './GlowLines';
import { flatGlow } from './logoGlowShader';
import { Wordmark } from './ui';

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
        {inView ? <GlowLines width={width} height={height} logo={size} /> : null}
      </View>
      <Wordmark size={size} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
});
