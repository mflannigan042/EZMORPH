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
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  const shown = Math.round(value);
  return (
    <View style={styles.gapTop}>
      <View style={styles.sliderHead}>
        <Label style={{ marginBottom: 0 }}>{label}</Label>
        <Text style={styles.sliderValue}>
          {shown > 0 && min < 0 ? '+' : ''}
          {shown}
          {unit}
        </Text>
      </View>
      <Slider
        accessibilityLabel={label}
        style={styles.slider}
        accessibilityValue={{ min, max, now: shown, text: `${shown}${unit}` }}
        // react-native-web's slider has no keyboard support, so add the ARIA values, a tab stop and the arrow keys.
        {...(Platform.OS === 'web'
          ? ({
              'aria-valuemin': min,
              'aria-valuemax': max,
              'aria-valuenow': shown,
              'aria-valuetext': `${shown}${unit}`,
              tabIndex: 0,
              onKeyDown: (e: { key: string; preventDefault: () => void }) => {
                const next = sliderKeyValue(e.key, value, min, max, 1);
                if (next === null) return;
                e.preventDefault();
                onChange(next);
              },
            } as object)
          : null)}
        minimumValue={min}
        maximumValue={max}
        step={1}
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
