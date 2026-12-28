import { Canvas, Fill, Group, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { Checkerboard } from '@/features/editor/EditorCanvas';
import { useReducedMotion } from '@/lib/useReducedMotion';

import { Backdrop, type CurrentPhoto } from './Backdrop';
import { shapeOf } from './shape';
import { blurOf, type BackdropSettings, type BackgroundKind } from './spec';

type Props = BackdropSettings & {
  kind: BackgroundKind;
  color: string;
  current: CurrentPhoto | null;
  width: number;
  height: number;
};

/**
 * The chosen background spilled into the preview pane around the picture: softened and dimmed so the
 * picture still stands out. It blooms in when the choice changes. A background with a shape has none.
 * Decoration only; never part of an export.
 */
export function Ambience({ kind, color, current, width, height, ...s }: Props) {
  const reduced = useReducedMotion();
  const [bloom] = useState(() => new Animated.Value(1));
  const shape = shapeOf(s.bgShape, kind);
  const choice = `${kind} ${s.bgPhoto?.length ?? 0}`;
  useEffect(() => {
    if (reduced) {
      bloom.setValue(1);
      return;
    }
    bloom.setValue(0);
    const run = Animated.timing(bloom, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' });
    run.start();
    return () => run.stop();
  }, [choice, reduced, bloom]);

  // A shaped background ends at its outline: everything around it stays empty.
  if (shape !== 'full') return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]} aria-hidden>
      <Animated.View
        style={{
          opacity: bloom,
          transform: [{ scale: bloom.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] }) }],
        }}>
        <Canvas style={{ width, height }}>
          {kind === 'transparent' ? (
            <Group opacity={0.14}>
              <Checkerboard width={width} height={height} />
            </Group>
          ) : (
            <Backdrop
              {...s}
              bgBlur={kind === 'blur' ? Math.max(60, blurOf(kind, s.bgBlur)) : s.bgBlur}
              kind={kind}
              color={color}
              current={current}
              width={width}
              height={height}
              span={Math.max(width, height)}
            />
          )}
          <Fill color={Colors.ink} opacity={0.42} />
          <Rect x={0} y={0} width={width} height={height}>
            <RadialGradient c={vec(width / 2, height / 2)} r={Math.hypot(width, height) / 2} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} positions={[0.45, 1]} />
          </Rect>
        </Canvas>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
