import Slider from '@react-native-community/slider';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

import { Label } from './ui';
import { steady } from './steady';

/**
 * A labelled slider with its current value on the right ("+" shown on a range that goes below zero).
 * Phones use this file; the web uses SliderRow.web.tsx, a real range input. Keep the props the same.
 */
function SliderRowFace({
  label,
  value,
  min,
  max,
  unit = '',
  step = 1,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  /** Slider step. Default 1. */
  step?: number;
  /** Text for the value when a plain rounded number is not right (a clock time, say). */
  format?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const shown = Math.round(value);
  const text = format ? format(value) : `${shown > 0 && min < 0 ? '+' : ''}${shown}${unit}`;
  return (
    <View style={styles.row}>
      <View style={styles.head}>
        <Label style={{ marginBottom: 0 }}>{label}</Label>
        <Text style={styles.value}>{text}</Text>
      </View>
      <Slider
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: shown, text }}
        style={styles.slider}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={Colors.emberHot}
        maximumTrackTintColor={Colors.control}
        thumbTintColor={Colors.cream}
      />
    </View>
  );
}

export const SliderRow = steady(SliderRowFace);

const styles = StyleSheet.create({
  row: { marginTop: Spacing.lg },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  value: { color: Colors.white, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  slider: { height: 44 }, // 44 px target; the track and thumb stay centred in it
});
