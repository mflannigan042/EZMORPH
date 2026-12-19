import { Text, TextInput, View } from 'react-native';

import { Chip, ChipRow, Label } from '@/components/ui';
import { CUSTOM_MAX, CUSTOM_MIN, KB_LIMITS, SIZE_GROUPS, sizesIn } from '@/constants/presets';
import { Colors, Spacing } from '@/constants/theme';
import { useEditor } from '@/features/editor/EditorContext';
import { EXPORT_FORMATS, FORMAT_ORDER, MIN_QUALITY } from '@/features/editor/exportFormat';
import { DPI_OPTIONS, SIZE_UNITS, setSide, swapSize } from '@/features/sizes/customSize';
import {
  MAX_CUSTOM_KB,
  MIN_CUSTOM_KB,
  formatBytes,
  formatKB,
  kbToBytes,
  parseCustomKB,
} from '@/features/sizes/targetSize';

import { SizeInput, SliderRow, styles } from './shared';

const SLIDE_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10];

export function SizePanel() {
  const {
    doc,
    edit,
    preset,
    sizeGroup,
    setSizeGroup,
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
  } = useEditor();
  const slides = doc.slides;
  return (
    <>
      <Label>Fit to</Label>
      <ChipRow>
        {SIZE_GROUPS.map((g) => (
          <Chip key={g} label={g} selected={g === sizeGroup} onPress={() => setSizeGroup(g)} />
        ))}
      </ChipRow>
      <ChipRow style={styles.gapTop}>
        {sizesIn(sizeGroup).map((p) => (
          <Chip
            key={p.id}
            label={p.short}
            sublabel={`${p.width}×${p.height}`}
            selected={p.id === preset.id}
            onPress={() => edit({ presetId: p.id }, 'preset')}
          />
        ))}
        <Chip
          label="Custom"
          sublabel={`${doc.customW}×${doc.customH}`}
          selected={preset.id === 'custom'}
          onPress={() => edit({ presetId: 'custom' }, 'preset')}
        />
      </ChipRow>
      {preset.maxKB ? (
        <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
          {preset.name} asks for a file under {formatBytes(kbToBytes(preset.maxKB))}. Pick a limit below.
        </Text>
      ) : null}
      <Label style={styles.gapTop}>Format</Label>
      <ChipRow>
        {FORMAT_ORDER.map((f) => (
          <Chip key={f} label={EXPORT_FORMATS[f].label} selected={format === f} onPress={() => setFormat(f)} />
        ))}
      </ChipRow>
      {EXPORT_FORMATS[format].lossy ? (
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
              placeholder={`Limit in KB, for example 250`}
              placeholderTextColor={Colors.muted}
              keyboardType="number-pad"
              inputMode="numeric"
              style={[styles.input, styles.gapTop]}
              accessibilityLabel="File-size limit in KB"
            />
          ) : null}
          <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
            {customOn && maxKB === null
              ? `Enter a whole number from ${MIN_CUSTOM_KB} to ${MAX_CUSTOM_KB.toLocaleString('en-US')} KB. `
              : ''}
            A KB here is 1,024 bytes, so “Under 100 KB” means up to 102,400 bytes. With a limit, quality drops
            only as far as needed, up to the Quality setting.
          </Text>
        </>
      ) : (
        <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
          PNG keeps every pixel, so it has no quality setting and can’t be squeezed under a file-size limit. Use
          JPG or WebP for a smaller file.
        </Text>
      )}
      <Label style={styles.gapTop}>Carousel</Label>
      <ChipRow>
        <Chip label="Off" selected={slides === 1} onPress={() => edit({ slides: 1 }, 'slides')} />
        {SLIDE_COUNTS.map((n) => (
          <Chip key={n} label={`${n} slides`} selected={slides === n} onPress={() => edit({ slides: n }, 'slides')} />
        ))}
      </ChipRow>
      {slides > 1 && (
        <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
          Your photo flows across {slides} slides with no gaps, so swiping feels like one picture. Drag text
          and stickers onto any slide.
        </Text>
      )}
      {preset.id === 'custom' && (
        <>
          <Label style={styles.gapTop}>Units</Label>
          <View style={styles.row}>
            {SIZE_UNITS.map((u) => (
              <Chip key={u} label={u} selected={doc.customUnit === u} onPress={() => edit({ customUnit: u }, 'custom-unit')} />
            ))}
            {doc.customUnit !== 'px' &&
              DPI_OPTIONS.map((d) => (
                <Chip key={d} label={`${d} DPI`} selected={doc.customDpi === d} onPress={() => edit({ customDpi: d }, 'custom-dpi')} />
              ))}
          </View>
          <View style={[styles.row, styles.gapTop, { alignItems: 'flex-end' }]}>
            <SizeInput
              label="Width"
              valuePx={doc.customW}
              unit={doc.customUnit}
              dpi={doc.customDpi}
              onCommit={(px) => {
                const s = setSide('w', px, { w: doc.customW, h: doc.customH }, doc.customRatio);
                edit({ customW: s.w, customH: s.h }, `custom-w-${Date.now()}`);
              }}
            />
            <Text style={styles.times}>×</Text>
            <SizeInput
              label="Height"
              valuePx={doc.customH}
              unit={doc.customUnit}
              dpi={doc.customDpi}
              onCommit={(px) => {
                const s = setSide('h', px, { w: doc.customW, h: doc.customH }, doc.customRatio);
                edit({ customW: s.w, customH: s.h }, `custom-h-${Date.now()}`);
              }}
            />
          </View>
          <View style={[styles.row, styles.gapTop]}>
            <Chip
              label={doc.customRatio === null ? 'Lock ratio' : 'Ratio locked'}
              selected={doc.customRatio !== null}
              onPress={() => edit({ customRatio: doc.customRatio === null ? doc.customW / doc.customH : null }, 'custom-lock')}
            />
            <Chip
              label="⇄ Swap"
              selected={false}
              onPress={() => {
                const s = swapSize({ w: doc.customW, h: doc.customH });
                edit(
                  { customW: s.w, customH: s.h, customRatio: doc.customRatio === null ? null : 1 / doc.customRatio },
                  `custom-swap-${Date.now()}`,
                );
              }}
            />
          </View>
          <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
            Exports at {doc.customW} × {doc.customH} px. Each side can be {CUSTOM_MIN} to {CUSTOM_MAX} px.
          </Text>
        </>
      )}
      <Label style={styles.gapTop}>Photo fit</Label>
      <View style={styles.row}>
        <Chip label="No crop" selected={doc.fit === 'contain'} onPress={() => edit({ fit: 'contain' }, 'fit')} />
        <Chip label="Fill frame" selected={doc.fit === 'cover'} onPress={() => edit({ fit: 'cover' }, 'fit')} />
      </View>
      <SliderRow
        label="Zoom"
        value={doc.zoom * 100}
        min={50}
        max={200}
        unit="%"
        onChange={(v) => edit({ zoom: v / 100 }, 'zoom')}
      />
      <View style={styles.row}>
        <Chip label="Centre photo" selected={false} onPress={() => edit({ panX: 0, panY: 0 }, `pan-centre-${Date.now()}`)} />
      </View>
      <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
        Drag the photo to move it. Pinch or scroll to zoom. Moving only works where the photo is bigger than the frame:
        Fill frame, or No crop zoomed in.
      </Text>
    </>
  );
}
