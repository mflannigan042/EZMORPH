import Slider from '@react-native-community/slider';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Label } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { sliderKeyValue } from '@/features/editor/sliderKeys';

/** A labelled slider with its value, keyboard arrows on the web and a 44 px touch target. */
export function SliderRow({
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
  /** Slider and arrow-key step. Default 1. */
  step?: number;
  /** Text for the value when a plain rounded number is not right (a clock time, say). */
  format?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const shown = Math.round(value);
  const text = format ? format(value) : `${shown}${unit}`;
  return (
    <View style={styles.gapTop}>
      <View style={styles.sliderHead}>
        <Label style={{ marginBottom: 0 }}>{label}</Label>
        <Text style={styles.sliderValue}>
          {format ? '' : shown > 0 && min < 0 ? '+' : ''}
          {format ? text : `${shown}${unit}`}
        </Text>
      </View>
      <Slider
        accessibilityLabel={label}
        style={styles.slider}
        accessibilityValue={{ min, max, now: shown, text }}
        // react-native-web's slider has no keyboard support, so add the ARIA values, a tab stop and the arrow keys.
        {...(Platform.OS === 'web'
          ? ({
              'aria-valuemin': min,
              'aria-valuemax': max,
              'aria-valuenow': shown,
              'aria-valuetext': text,
              tabIndex: 0,
              onKeyDown: (e: { key: string; preventDefault: () => void }) => {
                const next = sliderKeyValue(e.key, value, min, max, step);
                if (next === null) return;
                e.preventDefault();
                onChange(next);
              },
            } as object)
          : null)}
        minimumValue={min}
        maximumValue={max}
        step={step}
        value={value}
        onValueChange={onChange}
        minimumTrackTintColor={Colors.emberHot}
        maximumTrackTintColor={Colors.line}
        thumbTintColor={Colors.cream}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  gapTop: { marginTop: Spacing.lg },
  slider: { height: 44 }, // 44 px target; the track and thumb stay centred in it
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sliderValue: { color: Colors.cream, fontSize: 13, fontVariant: ['tabular-nums'] },
});
