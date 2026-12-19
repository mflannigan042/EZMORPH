import type { CSSProperties } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

import { Label } from './ui';

/**
 * Web version of SliderRow: a real `<input type="range">`, which the keyboard can focus and move (arrow
 * keys, Home, End, Page Up and Down) and screen readers announce. The community slider's web build is a
 * plain View that Tab skips. Same props and head row as the phone file; the look comes from the
 * `.ezm-range` rules in focusRing.web.ts.
 */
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
  const text = `${shown > 0 && min < 0 ? '+' : ''}${shown}${unit}`;
  const fill = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <View style={styles.row}>
      <View style={styles.head}>
        <Label style={{ marginBottom: 0 }}>{label}</Label>
        <Text style={styles.value}>{text}</Text>
      </View>
      <input
        className="ezm-range"
        type="range"
        aria-label={label}
        aria-valuetext={unit ? text : undefined}
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
        style={{ '--ezm-fill': `${fill}%` } as CSSProperties}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { marginTop: Spacing.lg },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  value: { color: Colors.cream, fontSize: 13, fontVariant: ['tabular-nums'] },
});
