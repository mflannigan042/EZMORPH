import Slider from '@react-native-community/slider';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip, ChipRow, Label } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { TEXT_COLORS, TEXT_FONTS } from '@/features/editor/fonts';
import type { TextLayer, TextShape } from '@/features/editor/layers';
import { formatUnit, parseSizeText, toPx, type SizeUnit } from '@/features/sizes/customSize';

const TEXT_SHAPES: { id: TextShape; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'box', label: 'Box' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'pill', label: 'Pill' },
];

/**
 * Number field for a custom size, typed in px, in or cm. Reports whole pixels (the limits are applied by
 * the caller) when the field loses focus or Enter is pressed. Text that isn't a number, or that shows the
 * same size again, changes nothing and the field goes back to the current value.
 */
export function SizeInput({
  label,
  valuePx,
  unit,
  dpi,
  onCommit,
}: {
  label: string;
  valuePx: number;
  unit: SizeUnit;
  dpi: number;
  onCommit: (px: number) => void;
}) {
  const shown = formatUnit(valuePx, unit, dpi);
  // Re-mount when the value changes elsewhere (undo, limits, unit), so the field shows it.
  const [version, setVersion] = useState(0);
  const commit = (text: string) => {
    const n = parseSizeText(text, unit);
    if (n !== null && text.trim().replace(',', '.') !== shown) onCommit(toPx(n, unit, dpi));
    setVersion((v) => v + 1);
  };
  return (
    <View style={{ gap: Spacing.xs }}>
      <Label style={{ marginBottom: 0 }}>{`${label} (${unit})`}</Label>
      <TextInput
        key={`${shown}-${version}`}
        accessibilityLabel={`Custom ${label.toLowerCase()} in ${unit === 'px' ? 'pixels' : unit === 'in' ? 'inches' : 'centimetres'}`}
        defaultValue={shown}
        keyboardType={unit === 'px' ? 'number-pad' : 'decimal-pad'}
        inputMode={unit === 'px' ? 'numeric' : 'decimal'}
        maxLength={7}
        returnKeyType="done"
        onEndEditing={(e) => commit(e.nativeEvent.text)}
        onSubmitEditing={(e) => commit(e.nativeEvent.text)}
        onBlur={(e) => commit((e.nativeEvent as unknown as { text?: string }).text ?? shown)}
        style={[styles.input, styles.sizeInput]}
      />
    </View>
  );
}

export function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <>
      <Label style={styles.gapTop}>{label}</Label>
      <View style={styles.row}>
        {TEXT_COLORS.map((c) => (
          <Pressable
            key={c}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${c}`}
            accessibilityState={{ selected: value === c }}
            onPress={() => onChange(c)}
            style={[styles.swatch, { backgroundColor: c }, value === c && styles.swatchOn]}
          />
        ))}
      </View>
    </>
  );
}

/** Controls for one text layer. */
export function TextControls({
  layer,
  update,
  onCenter,
  onDelete,
}: {
  layer: TextLayer;
  update: (patch: Partial<TextLayer>, key?: string) => void;
  onCenter: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <TextInput
        accessibilityLabel="Text"
        value={layer.text}
        onChangeText={(text) => update({ text }, 'text-typing')}
        placeholder="Type your text"
        placeholderTextColor={Colors.muted}
        maxLength={200}
        multiline
        style={[styles.input, styles.gapTop, { paddingVertical: Spacing.sm }]}
      />
      <Label style={styles.gapTop}>Font</Label>
      <ChipRow>
        {TEXT_FONTS.map((f) => (
          <Chip key={f.id} label={f.name} selected={layer.fontId === f.id} onPress={() => update({ fontId: f.id }, `font-${f.id}`)} />
        ))}
      </ChipRow>
      <SliderRow label="Size" value={layer.size} min={3} max={24} unit="%" onChange={(size) => update({ size }, 'size')} />
      <ColorRow label="Color" value={layer.color} onChange={(color) => update({ color }, `color-${color}`)} />
      <Label style={styles.gapTop}>Align</Label>
      <View style={styles.row}>
        {(['left', 'center', 'right'] as const).map((a) => (
          <Chip key={a} label={a[0].toUpperCase() + a.slice(1)} selected={layer.align === a} onPress={() => update({ align: a }, `align-${a}`)} />
        ))}
      </View>
      <Label style={styles.gapTop}>Shape behind text</Label>
      <View style={styles.row}>
        {TEXT_SHAPES.map((t) => (
          <Chip key={t.id} label={t.label} selected={layer.shape === t.id} onPress={() => update({ shape: t.id }, `shape-${t.id}`)} />
        ))}
      </View>
      {layer.shape !== 'none' ? (
        <ColorRow label="Shape color" value={layer.shapeColor} onChange={(shapeColor) => update({ shapeColor }, `shape-color-${shapeColor}`)} />
      ) : null}
      <Label style={styles.gapTop}>Style</Label>
      <View style={styles.row}>
        <Chip label="Outline" selected={layer.outline} onPress={() => update({ outline: !layer.outline }, `outline-${Date.now()}`)} />
        <Chip label="Shadow" selected={layer.shadow} onPress={() => update({ shadow: !layer.shadow }, `shadow-${Date.now()}`)} />
      </View>
      <SliderRow label="Rotation" value={layer.rotation} min={-180} max={180} unit="°" onChange={(rotation) => update({ rotation }, 'rotation')} />
      <View style={[styles.row, styles.gapTop]}>
        <Chip label="Center" selected={false} onPress={onCenter} />
        <Chip label="Delete" selected={false} onPress={onDelete} />
      </View>
    </>
  );
}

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

export const styles = StyleSheet.create({
  times: { color: Colors.muted, fontSize: 18, paddingBottom: 12 },
  hint: { color: Colors.muted, fontSize: 12, paddingBottom: 14 },
  sizeInput: { width: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gapTop: { marginTop: Spacing.lg },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: Colors.line },
  swatchOn: { borderColor: Colors.emberHot, transform: [{ scale: 1.08 }] },
  stickerBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerGlyph: { color: Colors.cream, fontSize: 22 },
  emojiGlyph: { fontSize: 26 },
  sliderHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sliderValue: { color: Colors.cream, fontSize: 13, fontVariant: ['tabular-nums'] },
  aiText: { color: Colors.muted, lineHeight: 21 },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.ink,
    color: Colors.cream,
    paddingHorizontal: Spacing.md,
    fontSize: 16,
  },
});
