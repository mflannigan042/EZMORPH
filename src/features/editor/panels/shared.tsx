import { useState } from 'react';
import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow, Label } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { ColorPicker } from '@/features/color/ColorPicker';
import { TEXT_COLORS, TEXT_FONTS } from '@/features/editor/fonts';
import type { Layer, TextBorder, TextLayer, TextShape } from '@/features/editor/layers';
import { WORD_SHAPES } from '@/features/editor/wordShapes';
import { parseColor, rgbaToHex } from '@/features/color/colorMath';
import { formatUnit, parseSizeText, toPx, type SizeUnit } from '@/features/sizes/customSize';
import { useEditor } from '@/features/editor/EditorContext';
import { photoPlace } from '@/features/editor/photoPlace';

/** Zooms the photo. Only Resize & crop offers zoom (owner's choice). */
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

/** Moves the photo in its frame without dragging. Only the ways it can move are offered: one that fits its frame can't. */
export function PhotoMoveSliders() {
  const { doc, edit, preset, state, photoW, photoH } = useEditor();
  if (!photoW || !photoH) return null;
  const { overflowX, overflowY } = photoPlace(doc, { w: photoW, h: photoH }, state.crop, preset.width * doc.slides, preset.height);
  // Less than a pixel is rounding, not room.
  return (
    <>
      {overflowX >= 1 ? (
        <SliderRow label="Move left / right" value={Math.round(doc.panX * 100)} min={-100} max={100} onChange={(v) => edit({ panX: v / 100 }, 'pan-x')} />
      ) : null}
      {overflowY >= 1 ? (
        <SliderRow label="Move up / down" value={Math.round(doc.panY * 100)} min={-100} max={100} onChange={(v) => edit({ panY: v / 100 }, 'pan-y')} />
      ) : null}
    </>
  );
}

/** Moves a text or sticker without dragging: 0 is the middle of the picture, or of the whole strip of a carousel. */
export function LayerMoveSliders({ layer }: { layer: Layer }) {
  const { doc, updateLayer } = useEditor();
  return (
    <>
      <SliderRow
        label="Move left / right"
        value={(layer.x * 2 - 1) * 100}
        min={-100}
        max={100}
        // The same step on a slide as on a single photo.
        step={1 / doc.slides}
        onChange={(v) => updateLayer(layer.id, { x: (v / 100 + 1) / 2 }, 'move-x')}
      />
      <SliderRow label="Move up / down" value={(layer.y * 2 - 1) * 100} min={-100} max={100} onChange={(v) => updateLayer(layer.id, { y: (v / 100 + 1) / 2 }, 'move-y')} />
    </>
  );
}

const TEXT_SHAPES: { id: TextShape; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'box', label: 'Box' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'pill', label: 'Pill' },
];

const TEXT_BORDERS: { id: TextBorder; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'solid', label: 'Solid' },
  { id: 'double', label: 'Double' },
  { id: 'dashed', label: 'Dashed' },
  { id: 'dotted', label: 'Dotted' },
  { id: 'corners', label: 'Corners' },
  { id: 'glow', label: 'Glow' },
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
  const wordShape = layer.wordShape ?? 'straight';
  const border = layer.border ?? 'none';
  const background = parseColor(layer.shapeColor);
  return (
    <>
      <Label style={styles.gapTop}>Word shape</Label>
      <View style={styles.row}>
        {WORD_SHAPES.map((s) => (
          <Chip key={s.id} label={s.label} selected={wordShape === s.id} onPress={() => update({ wordShape: s.id }, `word-${s.id}`)} />
        ))}
      </View>
      <Label style={styles.gapTop}>Font</Label>
      <ChipRow>
        {TEXT_FONTS.map((f) => (
          <Chip key={f.id} label={f.name} selected={layer.fontId === f.id} onPress={() => update({ fontId: f.id }, `font-${f.id}`)} />
        ))}
      </ChipRow>
      <SliderRow label="Size" value={layer.size} min={3} max={24} unit="%" onChange={(size) => update({ size }, 'size')} />
      <ColorPicker
        label="Text color"
        value={layer.color}
        onChange={(color) => update({ color }, 'text-color')}
        alpha
        swatches={TEXT_COLORS}
        style={styles.gapTop}
      />
      {wordShape === 'straight' ? (
        <>
          <Label style={styles.gapTop}>Align</Label>
          <View style={styles.row}>
            {(['left', 'center', 'right'] as const).map((a) => (
              <Chip key={a} label={a[0].toUpperCase() + a.slice(1)} selected={layer.align === a} onPress={() => update({ align: a }, `align-${a}`)} />
            ))}
          </View>
        </>
      ) : null}
      <Label style={styles.gapTop}>Background shape</Label>
      <View style={styles.row}>
        {TEXT_SHAPES.map((t) => (
          <Chip key={t.id} label={t.label} selected={layer.shape === t.id} onPress={() => update({ shape: t.id }, `shape-${t.id}`)} />
        ))}
      </View>
      {/* From clear to solid. Raising it with no shape chosen gives the text a rounded one. */}
      <SliderRow
        label="Background"
        value={layer.shape === 'none' ? 0 : Math.round(background.a * 100)}
        min={0}
        max={100}
        unit="%"
        onChange={(v) =>
          update(
            { shape: layer.shape === 'none' ? 'rounded' : layer.shape, shapeColor: rgbaToHex({ ...background, a: v / 100 }, true) },
            'background',
          )
        }
      />
      {layer.shape !== 'none' ? (
        <ColorPicker
          label="Background color"
          value={layer.shapeColor}
          onChange={(shapeColor) => update({ shapeColor }, 'shape-color')}
          alpha
          swatches={TEXT_COLORS}
          style={styles.gapTop}
        />
      ) : null}
      <Label style={styles.gapTop}>Border</Label>
      <View style={styles.row}>
        {TEXT_BORDERS.map((b) => (
          <Chip key={b.id} label={b.label} selected={border === b.id} onPress={() => update({ border: b.id }, `border-${b.id}`)} />
        ))}
      </View>
      {border !== 'none' ? (
        <>
          <SliderRow label="Thickness" value={layer.borderWidth ?? 4} min={1} max={10} unit="" onChange={(borderWidth) => update({ borderWidth }, 'border-width')} />
          <ColorPicker
            label="Border color"
            value={layer.borderColor ?? '#FFFFFF'}
            onChange={(borderColor) => update({ borderColor }, 'border-color')}
            alpha
            swatches={TEXT_COLORS}
            style={styles.gapTop}
          />
        </>
      ) : null}
      <Label style={styles.gapTop}>Style</Label>
      <View style={styles.row}>
        <Chip label="Outline" selected={layer.outline} onPress={() => update({ outline: !layer.outline }, `outline-${Date.now()}`)} />
        <Chip label="Shadow" selected={layer.shadow} onPress={() => update({ shadow: !layer.shadow }, `shadow-${Date.now()}`)} />
      </View>
      <SliderRow label="Rotation" value={layer.rotation} min={-180} max={180} unit="°" onChange={(rotation) => update({ rotation }, 'rotation')} />
      <LayerMoveSliders layer={layer} />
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
  times: { color: Colors.muted, fontSize: 19, paddingBottom: 12 },
  hint: { color: Colors.muted, fontSize: 14, paddingBottom: 14 },
  sizeInput: { width: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gapTop: { marginTop: Spacing.lg },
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
  aiText: { color: Colors.muted, fontSize: 16, lineHeight: 23 },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.control,
    backgroundColor: Colors.ink,
    color: Colors.cream,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.md + 40,
    fontSize: 17,
  },
});
