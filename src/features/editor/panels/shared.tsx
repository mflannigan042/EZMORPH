import { useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { pressedProps } from '@/components/a11y';
import { colorName, isLightColor } from '@/components/colorName';
import { Icon } from '@/components/Icon';
import { HoverPressable } from '@/components/HoverPressable';
import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow, Label } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { TEXT_COLORS, TEXT_FONTS } from '@/features/editor/fonts';
import type { TextLayer, TextShape } from '@/features/editor/layers';
import { colorFromHsva, colorToHsva } from '@/features/editor/colorMath';
import { formatUnit, parseSizeText, toPx, type SizeUnit } from '@/features/sizes/customSize';
import { useEditor } from '@/features/editor/EditorContext';

import { ColorPicker } from './ColorPicker';

export function ZoomSlider() {
  const { doc, edit } = useEditor();
  return (
    <SliderRow
      label="Zoom"
      value={doc.zoom * 100}
      min={50}
      max={200}
      unit="%"
      onChange={(v) => edit({ zoom: v / 100 }, 'zoom')}
    />
  );
}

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

/**
 * One colour swatch: named for a screen reader ("Border color White"), outlined so a swatch close to the
 * panel colour still shows, and a check mark inside when chosen. Use it for every swatch row.
 */
export function Swatch({ color, label, selected, onPress }: { color: string; label: string; selected: boolean; onPress: () => void }) {
  return (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${colorName(color)}`}
      hoverStyle={{ borderColor: Colors.chipOn }}
      {...pressedProps(selected)}
      onPress={onPress}
      style={[styles.swatch, { backgroundColor: color }, selected && styles.swatchOn]}>
      {selected ? <Icon name="check" size={22} color={isLightColor(color) ? Colors.onChipOn : Colors.cream} /> : null}
    </HoverPressable>
  );
}

export function ColorRow({
  label,
  value,
  onChange,
  expanded,
  onToggle,
}: {
  label: string;
  value: string;
  onChange: (c: string) => void;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <Label style={styles.gapTop}>{label}</Label>
      <View style={styles.row}>
        <Chip label={expanded ? 'Close' : 'Custom'} selected={expanded} onPress={onToggle} />
        {TEXT_COLORS.map((c) => (
          <Swatch key={c} color={c} label={label} selected={value === c} onPress={() => onChange(c)} />
        ))}
      </View>
      {expanded ? <ColorPicker label={label} value={value} onChange={onChange} /> : null}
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
  const [openColor, setOpenColor] = useState<'text' | 'shape' | null>(null);
  return (
    <>
      <Label style={styles.gapTop}>Font</Label>
      <ChipRow>
        {TEXT_FONTS.map((f) => (
          <Chip key={f.id} label={f.name} selected={layer.fontId === f.id} onPress={() => update({ fontId: f.id }, `font-${f.id}`)} />
        ))}
      </ChipRow>
      <SliderRow label="Size" value={layer.size} min={3} max={24} unit="%" onChange={(size) => update({ size }, 'size')} />
      <ColorRow
        label="Color"
        value={layer.color}
        onChange={(color) => update({ color }, 'text-color')}
        expanded={openColor === 'text'}
        onToggle={() => setOpenColor(openColor === 'text' ? null : 'text')}
      />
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
        <>
          <ColorRow
            label="Shape color"
            value={layer.shapeColor}
            onChange={(shapeColor) => update({ shapeColor }, 'shape-color')}
            expanded={openColor === 'shape'}
            onToggle={() => setOpenColor(openColor === 'shape' ? null : 'shape')}
          />
          <SliderRow
            label="Shape opacity"
            value={Math.round(colorToHsva(layer.shapeColor).alpha * 100)}
            min={0}
            max={100}
            unit="%"
            onChange={(opacity) =>
              update(
                { shapeColor: colorFromHsva({ ...colorToHsva(layer.shapeColor), alpha: opacity / 100 }) },
                'shape-opacity',
              )
            }
          />
        </>
      ) : null}
      <Label style={styles.gapTop}>Style</Label>
      <View style={styles.row}>
        <Chip label="Outline" selected={layer.outline} onPress={() => update({ outline: !layer.outline }, `outline-${Date.now()}`)} />
        <Chip label="Shadow" selected={layer.shadow} onPress={() => update({ shadow: !layer.shadow }, `shadow-${Date.now()}`)} />
      </View>
      <SliderRow label="Rotation" value={layer.rotation} min={-180} max={180} unit="°" onChange={(rotation) => update({ rotation }, 'rotation')} />
      <View style={[styles.row, styles.gapTop]}>
        <Chip label="Center" selected={false} action onPress={onCenter} />
        <Chip label="Delete" selected={false} action onPress={onDelete} />
      </View>
    </>
  );
}

/** A raised group of related controls with a small heading. */
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      {title ? <Label>{title}</Label> : null}
      {children}
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.raised,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.lg,
  },
  times: { color: Colors.muted, fontSize: 18, paddingBottom: 12 },
  hint: { color: Colors.muted, fontSize: 12, paddingBottom: 14 },
  sizeInput: { width: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gapTop: { marginTop: Spacing.lg },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: Colors.muted, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 3, borderColor: Colors.chipOn },
  stickerBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerGlyph: { color: Colors.cream, fontSize: 22 },
  emojiGlyph: { fontSize: 26 },
    aiText: { color: Colors.muted, lineHeight: 21 },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.control,
    backgroundColor: Colors.ink,
    color: Colors.cream,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.md + 40,
    fontSize: 16,
  },
});
