import { Canvas, Fill, Group, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import { memo, useEffect, useState } from 'react';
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

/** What it is drawn from, besides the photo. */
const KEYS = ['kind', 'color', 'width', 'height', 'gradientFrom', 'gradientTo', 'gradientIntensity', 'bgBlur', 'bgPhoto', 'artTick', 'bgZoom', 'bgShape'] as const;

/** How many times smaller than the pane it is drawn. */
const SMALL = 4;

const Spill = memo(function Spill({ kind, color, current, width, height, ...s }: Props) {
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
  // A blurred backdrop needs few pixels: it is drawn small and stretched, which is a fraction of the work.
  const small = kind === 'transparent' ? 1 : SMALL;
  const [w, h] = [Math.ceil(width / small), Math.ceil(height / small)];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]} aria-hidden>
      <Animated.View
        style={{
          opacity: bloom,
          transform: [{ scale: bloom.interpolate({ inputRange: [0, 1], outputRange: [1.12, 1] }) }],
        }}>
        <Canvas style={{ width: w, height: h, transform: [{ scale: small }], marginLeft: (w * (small - 1)) / 2, marginTop: (h * (small - 1)) / 2 }}>
          {kind === 'transparent' ? (
            <Group opacity={0.14}>
              <Checkerboard width={w} height={h} />
            </Group>
          ) : (
            <Backdrop
              {...s}
              bgBlur={kind === 'blur' ? Math.max(60, blurOf(kind, s.bgBlur)) : s.bgBlur}
              kind={kind}
              color={color}
              current={current}
              width={w}
              height={h}
              span={Math.max(w, h)}
            />
          )}
          <Fill color={Colors.ink} opacity={0.42} />
          <Rect x={0} y={0} width={w} height={h}>
            <RadialGradient c={vec(w / 2, h / 2)} r={Math.hypot(w, h) / 2} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} positions={[0.45, 1]} />
          </Rect>
        </Canvas>
      </Animated.View>
    </View>
  );
}, sameAmbience);

/** How long nothing must change before the softened background follows. */
const REST_MS = 160;
/** A change to one of these is followed at once. The others are sliders. */
const AT_ONCE = ['kind', 'width', 'height', 'bgPhoto', 'artTick', 'bgShape'] as const;

/**
 * The chosen background spilled into the preview pane around the picture: softened and dimmed so the
 * picture still stands out. It blooms in when the choice changes. A background with a shape has none.
 * Decoration only; never part of an export.
 * It follows a slider when the slider rests: blurring a pane for every step is slow, and nobody looks at the edge meanwhile.
 */
export function Ambience(props: Props) {
  const [shown, setShown] = useState(props);
  const now = shown.current?.image !== props.current?.image || AT_ONCE.some((k) => shown[k] !== props[k]);
  if (now) setShown(props);
  const behind = !now && !sameAmbience(shown, props);
  useEffect(() => {
    if (!behind) return;
    const timer = setTimeout(() => setShown(props), REST_MS);
    return () => clearTimeout(timer);
  }, [behind, props]);
  return <Spill {...shown} />;
}

/** Most edits (a border, text, a slider of the photo's place) don't change this, and blurring it again is slow. */
function sameAmbience(a: Props, b: Props): boolean {
  return a.current?.image === b.current?.image && KEYS.every((k) => a[k] === b[k]) && JSON.stringify([a.current?.transform(0, 0, 1), a.current?.matrix]) === JSON.stringify([b.current?.transform(0, 0, 1), b.current?.matrix]);
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } });
