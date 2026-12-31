import { StyleSheet, Text, TextInput, View } from 'react-native';

import { CompareSwitch } from '@/components/CompareSlider';
import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow, Label } from '@/components/ui';
import { KB_LIMITS } from '@/constants/presets';
import { Colors, Spacing } from '@/constants/theme';
import { originalSizePatch } from '@/features/editor/doc';
import { headlineSaving } from '@/features/editor/compressSummary';
import { useEditor } from '@/features/editor/EditorContext';
import { EXPORT_FORMATS, FORMAT_ORDER, MIN_QUALITY } from '@/features/editor/exportFormat';
import { MAX_CUSTOM_KB, MIN_CUSTOM_KB, formatBytes, formatKB, parseCustomKB } from '@/features/sizes/targetSize';

import { Card, styles } from './shared';

function Row({ label, value, tone }: { label: string; value: string; tone?: 'result' }) {
  return (
    <View style={local.row}>
      <Text style={local.rowLabel}>{label}</Text>
      <Text style={[local.rowValue, tone === 'result' && { color: Colors.glow }]}>{value}</Text>
    </View>
  );
}

/** Format, quality and file-size limit, with the measured result and a full-quality comparison. */
export function CompressPanel() {
  const {
    doc,
    edit,
    preset,
    original,
    format,
    setFormat,
    quality,
    setQuality,
    maxKB,
    setMaxKB,
    customOn,
    setCustomOn,
    customText,
    setCustomText,
    estimate,
    originalBytes,
    compare,
    setCompare,
  } = useEditor();
  const lossy = EXPORT_FORMATS[format].lossy;
  const slides = doc.slides;
  const { bytes, estimating } = estimate;
  const saving =
    !estimating && bytes !== null
      ? headlineSaving({ atOriginalSize: preset.id === 'original' && slides === 1, originalBytes, fullBytes: estimate.fullBytes, bytes })
      : null;
  const newFile = estimating
    ? 'Estimating…'
    : bytes === null
      ? '—'
      : `about ${formatBytes(bytes)}${slides > 1 ? ' per slide' : ''}`;

  return (
    <>
      <Label>Format</Label>
      <ChipRow>
        {FORMAT_ORDER.map((f) => (
          <Chip key={f} label={EXPORT_FORMATS[f].label} selected={format === f} onPress={() => setFormat(f)} />
        ))}
      </ChipRow>
      {lossy ? (
        <>
          <SliderRow label="Quality" value={quality} min={MIN_QUALITY} max={100} unit="%" onChange={(v) => setQuality(Math.round(v))} />
          <Label style={styles.gapTop}>File size</Label>
          <ChipRow>
            <Chip
              label="No limit"
              selected={maxKB === null && !customOn}
              onPress={() => {
                setCustomOn(false);
                setMaxKB(null);
              }}
            />
            {KB_LIMITS.map((k) => (
              <Chip
                key={k}
                label={`Under ${formatKB(k)}`}
                selected={!customOn && maxKB === k}
                onPress={() => {
                  setCustomOn(false);
                  setMaxKB(k);
                }}
              />
            ))}
            <Chip
              label="Custom"
              selected={customOn}
              onPress={() => {
                setCustomOn(true);
                setMaxKB(parseCustomKB(customText));
              }}
            />
          </ChipRow>
          {customOn ? (
            <TextInput
              value={customText}
              onChangeText={(t) => {
                const digits = t.replace(/\D/g, '').slice(0, 5);
                setCustomText(digits);
                setMaxKB(parseCustomKB(digits));
              }}
              placeholder="Limit in KB, for example 250"
              placeholderTextColor={Colors.muted}
              keyboardType="number-pad"
              inputMode="numeric"
              style={[styles.input, styles.gapTop]}
              accessibilityLabel="File-size limit in KB"
            />
          ) : null}
          <Text style={[styles.hint, local.hintTop]}>
            {customOn && maxKB === null
              ? `Enter a whole number from ${MIN_CUSTOM_KB} to ${MAX_CUSTOM_KB.toLocaleString('en-US')} KB. `
              : ''}
            A KB here is 1,024 bytes, so “Under 100 KB” means up to 102,400 bytes. With a limit, quality drops
            only as far as needed, up to the Quality setting.
          </Text>
        </>
      ) : (
        <Text style={[styles.hint, local.hintTop]}>
          PNG keeps every pixel, so it has no quality setting and can’t be squeezed under a file-size limit. Use
          JPG or WebP for a smaller file.
        </Text>
      )}
      <Card title="Result">
        <Row label="Your original file" value={originalBytes !== null ? formatBytes(originalBytes) : '—'} />
        <Row label="New file" value={newFile} tone="result" />
        <Row label="New size" value={`${preset.width} × ${preset.height} px`} />
        {saving ? <Row label={`Compared with ${saving.against}`} value={saving.label} tone="result" /> : null}
        {!estimating && estimate.quality !== null ? <Row label="Quality used" value={`${estimate.quality}%`} /> : null}
        {!estimating && estimate.missed ? <Text style={[styles.hint, local.hintTop]}>{estimate.missed}</Text> : null}
        {/* Opened from Resize, the file is saved at the size chosen there. This makes the file smaller but not the picture. */}
        {preset.id !== 'original' && original ? (
          <Chip
            label="Keep the photo’s own size"
            sublabel={`${original.width} × ${original.height} px`}
            selected={false}
            action
            onPress={() => edit({ ...originalSizePatch(doc), slides: 1 }, 'preset')}
            style={local.ownSize}
          />
        ) : null}
      </Card>
      <CompareSwitch
        label="Compare"
        hint="Full quality on the left, compressed on the right."
        value={compare}
        onChange={setCompare}
      />
    </>
  );
}

const local = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: Spacing.md, paddingVertical: 2 },
  rowLabel: { color: Colors.muted, fontSize: 15, flexShrink: 1 },
  rowValue: { color: Colors.cream, fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  ownSize: { alignSelf: 'flex-start', marginTop: Spacing.md },
  hintTop: { paddingBottom: 0, marginTop: Spacing.sm },
});
