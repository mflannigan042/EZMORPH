import { Canvas, Circle, RadialGradient, SweepGradient, vec } from '@shopify/react-native-skia';
import * as React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { SliderRow } from '@/components/SliderRow';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { colorFromHsva, colorHex, colorToHsva, parseColor, type Hsva } from '@/features/editor/colorMath';

const WHEEL_SIZE = 216;
const WHEEL_RADIUS = WHEEL_SIZE / 2 - 12;
const HUE_STOPS = [0, 60, 120, 180, 240, 300, 360];
const HUES = HUE_STOPS.map((hue) => colorFromHsva({ hue, saturation: 1, value: 1, alpha: 1 }));
const HUE_POSITIONS = HUE_STOPS.map((hue) => hue / 360);

export function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (color: string) => void }) {
  const hsva = colorToHsva(value);
  const [hexDraft, setHexDraft] = React.useState<string | null>(null);
  const center = WHEEL_SIZE / 2;
  const markerRadius = hsva.value * WHEEL_RADIUS;
  const angle = (hsva.hue * Math.PI) / 180;
  const markerX = center + Math.cos(angle) * markerRadius;
  const markerY = center + Math.sin(angle) * markerRadius;

  const setColor = (patch: Partial<Hsva>) => {
    onChange(colorFromHsva({ ...hsva, ...patch }));
    setHexDraft(null);
  };
  const setFromTouch = (event: GestureResponderEvent) => {
    const dx = event.nativeEvent.locationX - center;
    const dy = event.nativeEvent.locationY - center;
    const distance = Math.min(WHEEL_RADIUS, Math.hypot(dx, dy));
    const hue = distance < 1 ? hsva.hue : (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    setColor({ hue, value: distance / WHEEL_RADIUS });
  };
  const handleKeyDown = (event: NativeSyntheticEvent<{ key: string }>) => {
    const key = event.nativeEvent.key;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      event.preventDefault();
      setColor({ hue: (hsva.hue + (key === 'ArrowRight' ? 5 : -5) + 360) % 360 });
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      event.preventDefault();
      setColor({ value: Math.max(0, Math.min(1, hsva.value + (key === 'ArrowUp' ? 0.05 : -0.05))) });
    } else if (key === 'Home' || key === 'End') {
      event.preventDefault();
      setColor({ value: key === 'Home' ? 0 : 1 });
    }
  };

  return (
    <View style={styles.picker}>
      <Text style={styles.hint}>Hue around the wheel; brightness from center to edge.</Text>
      <View style={styles.previewRow}>
        <View style={[styles.preview, { backgroundColor: value }]} />
        <View style={{ flex: 1 }}>
          <TextInput
            style={styles.hexInput}
            value={hexDraft ?? colorHex(value)}
            onChangeText={setHexDraft}
            onEndEditing={(e) => {
              try {
                const hex = e.nativeEvent.text.startsWith('#') ? e.nativeEvent.text : `#${e.nativeEvent.text}`;
                parseColor(hex);
                onChange(hex);
              } catch {
                setHexDraft(null);
              }
            }}
          />
        </View>
        <Text style={styles.previewText}>{`${Math.round(hsva.alpha * 100)}% opacity`}</Text>
      </View>
      <Pressable
        accessible
        focusable
        accessibilityRole="adjustable"
        accessibilityLabel={`${label} color wheel`}
        accessibilityHint="Use the wheel to change hue and brightness. Use the saturation and opacity sliders below."
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round(hsva.value * 100),
          text: `${Math.round(hsva.hue)} degrees hue, ${Math.round(hsva.value * 100)} percent brightness`,
        }}
        accessibilityActions={[
          { name: 'increment', label: 'Increase brightness' },
          { name: 'decrement', label: 'Decrease brightness' },
          { name: 'increaseHue', label: 'Increase hue' },
          { name: 'decreaseHue', label: 'Decrease hue' },
        ]}
        onAccessibilityAction={(event) => {
          const action = event.nativeEvent.actionName;
          if (action === 'increment') setColor({ value: Math.min(1, hsva.value + 0.05) });
          else if (action === 'decrement') setColor({ value: Math.max(0, hsva.value - 0.05) });
          else if (action === 'increaseHue') setColor({ hue: (hsva.hue + 5) % 360 });
          else if (action === 'decreaseHue') setColor({ hue: (hsva.hue - 5 + 360) % 360 });
        }}
        onKeyDown={Platform.OS === 'web' ? handleKeyDown : undefined}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={setFromTouch}
        onResponderMove={setFromTouch}
        style={styles.wheel}>
        <Canvas pointerEvents="none" style={styles.canvas}>
          <Circle cx={center} cy={center} r={WHEEL_RADIUS}>
            <SweepGradient c={vec(center, center)} colors={HUES} positions={HUE_POSITIONS} />
          </Circle>
          <Circle cx={center} cy={center} r={WHEEL_RADIUS} color={`rgba(255,255,255,${1 - hsva.saturation})`} />
          <Circle cx={center} cy={center} r={WHEEL_RADIUS}>
            <RadialGradient c={vec(center, center)} r={WHEEL_RADIUS} colors={['#000000', 'rgba(0,0,0,0)']} positions={[0, 1]} />
          </Circle>
          <Circle cx={markerX} cy={markerY} r={9} color={Colors.ink} style="stroke" strokeWidth={4} />
          <Circle cx={markerX} cy={markerY} r={9} color={Colors.cream} style="stroke" strokeWidth={2} />
        </Canvas>
      </Pressable>
      <SliderRow
        label="Saturation"
        value={hsva.saturation * 100}
        min={0}
        max={100}
        unit="%"
        onChange={(saturation) => setColor({ saturation: saturation / 100 })}
      />
      <SliderRow
        label="Opacity"
        value={hsva.alpha * 100}
        min={0}
        max={100}
        unit="%"
        onChange={(opacity) => setColor({ alpha: opacity / 100 })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: Spacing.xs, marginTop: Spacing.sm },
  hint: { color: Colors.muted, fontSize: 12, lineHeight: 18 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  preview: { width: 44, height: 44, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.edge },
  hexInput: {
    paddingHorizontal: Spacing.sm,
    color: Colors.cream,
    fontSize: 16,
    borderWidth: 1,
    borderColor: Colors.control,
    borderRadius: Radius.md,
    height: 44,
  },
  previewText: { color: Colors.cream, fontSize: 13, fontVariant: ['tabular-nums'] },
  wheel: { alignSelf: 'center', width: WHEEL_SIZE, height: WHEEL_SIZE, borderRadius: WHEEL_SIZE / 2, overflow: 'hidden' },
  canvas: { width: WHEEL_SIZE, height: WHEEL_SIZE },
});
