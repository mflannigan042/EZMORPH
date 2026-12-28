import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SliderRow } from '@/components/SliderRow';
import { Chip } from '@/components/ui';
import { Colors, Spacing, Type } from '@/constants/theme';
import { ColorPicker } from '@/features/color/ColorPicker';
import { ART_BACKGROUNDS, artBackground } from '@/features/art/artIds';

import { pickBackground } from './photo';
import { BG_SHAPES, shapeOf } from './shape';
import { BG_ZOOM_MAX, GRADIENT_DEFAULTS, blurOf, type BackdropSettings, type BackgroundKind } from './spec';

export type BackgroundValue = BackdropSettings & { kind: BackgroundKind; color: string };

const KINDS: { id: BackgroundKind; label: string }[] = [
  { id: 'blur', label: 'Photo' },
  { id: 'color', label: 'Color' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'transparent', label: 'Transparent' },
];

/** The background options, for the editor and Collage. `key` names the change for undo. */
export function BackgroundControls({
  value,
  onChange,
  swatches,
}: {
  value: BackgroundValue;
  onChange: (patch: Partial<BackgroundValue>, key: string) => void;
  swatches: readonly string[];
}) {
  const [error, setError] = useState<string | null>(null);
  const { kind } = value;
  const ours = artBackground(value.bgPhoto) !== null;
  const blur = blurOf(kind, value.bgBlur);
  const importPhoto = () => {
    setError(null);
    pickBackground()
      .then((bgPhoto) => {
        if (bgPhoto) onChange({ bgPhoto, kind: 'blur', ...(ours ? { bgBlur: undefined } : null) }, `bg-photo-${Date.now()}`);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'That photo couldn’t be opened.'));
  };
  return (
    <View style={styles.box}>
      <View style={styles.row}>
        {KINDS.map((k) => (
          <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => onChange({ kind: k.id }, 'bg')} />
        ))}
      </View>
      {kind === 'blur' ? (
        <View style={styles.row}>
          <Chip label="Current photo" selected={!value.bgPhoto} onPress={() => onChange({ bgPhoto: undefined, ...(ours ? { bgBlur: undefined } : null) }, 'bg-current')} />
          {/* Shown sharp to begin with: the scratches and the grain are the point. */}
          {ART_BACKGROUNDS.map((b) => (
            <Chip
              key={b.id}
              label={b.name}
              selected={value.bgPhoto === b.id}
              onPress={() => onChange({ bgPhoto: b.id, ...(ours ? null : { bgBlur: 0 }) }, 'bg-ours')}
            />
          ))}
          <Chip label={value.bgPhoto && !ours ? 'Imported photo (change)' : 'Import photo'} selected={!!value.bgPhoto && !ours} onPress={importPhoto} />
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {kind !== 'transparent' ? (
        <>
          <Text style={styles.label}>Background shape</Text>
          <View style={styles.row}>
            {BG_SHAPES.map((s) => (
              <Chip key={s.id} label={s.label} selected={shapeOf(value.bgShape) === s.id} onPress={() => onChange({ bgShape: s.id }, 'bg-shape')} />
            ))}
          </View>
          {shapeOf(value.bgShape) !== 'full' ? (
            <Text style={styles.hint}>Outside the shape is clear. Save as PNG or WebP to keep it clear: a JPG can’t be see-through, so it fills with a plain color.</Text>
          ) : null}
        </>
      ) : null}
      {kind === 'color' ? (
        <ColorPicker label="Background color" value={value.color} onChange={(color) => onChange({ color }, 'bg-color')} swatches={swatches} />
      ) : null}
      {kind === 'gradient' ? (
        <>
          <ColorPicker
            label="Gradient first color"
            value={value.gradientFrom ?? GRADIENT_DEFAULTS.from}
            onChange={(gradientFrom) => onChange({ gradientFrom }, 'bg-from')}
            swatches={swatches}
          />
          <ColorPicker
            label="Gradient second color"
            value={value.gradientTo ?? GRADIENT_DEFAULTS.to}
            onChange={(gradientTo) => onChange({ gradientTo }, 'bg-to')}
            swatches={swatches}
          />
          <SliderRow
            label="Gradient intensity"
            value={value.gradientIntensity ?? GRADIENT_DEFAULTS.intensity}
            min={0}
            max={100}
            unit="%"
            onChange={(gradientIntensity) => onChange({ gradientIntensity }, 'bg-intensity')}
          />
        </>
      ) : null}
      {kind !== 'transparent' ? (
        <SliderRow label="Background blur" value={blur} min={0} max={100} unit="%" onChange={(bgBlur) => onChange({ bgBlur }, 'bg-blur')} />
      ) : null}
      {kind === 'blur' || (kind !== 'transparent' && blur > 0) ? (
        <SliderRow
          label="Background zoom"
          value={Math.round((value.bgZoom ?? 1) * 100)}
          min={100}
          max={BG_ZOOM_MAX * 100}
          unit="%"
          onChange={(v) => onChange({ bgZoom: v / 100 }, 'bg-zoom')}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  error: { color: Colors.danger, fontSize: 14 },
  label: { ...Type.label, color: Colors.white, textTransform: 'uppercase' },
  hint: { color: Colors.muted, fontSize: 14 },
});
