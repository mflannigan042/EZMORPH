import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { FormatCard } from '@/components/FormatCard';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow, Label } from '@/components/ui';
import { CUSTOM_MAX, CUSTOM_MIN, KB_LIMITS, SIZE_GROUPS, sizesIn, type SizePreset } from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { CROPS, FEATURED_CROPS, originalSizePatch } from '@/features/editor/doc';
import { useEditor, type ResizeSub } from '@/features/editor/EditorContext';
import { DPI_OPTIONS, SIZE_UNITS, setSide, swapSize } from '@/features/sizes/customSize';
import { kbLimitFor, resolvePreset } from '@/features/sizes/resolvePreset';
import { formatBytes, kbToBytes } from '@/features/sizes/targetSize';

import { Card, SizeInput, styles, ZoomSlider } from './shared';

const SLIDE_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const SUBS: { id: ResizeSub; label: string }[] = [
  { id: 'size', label: 'Size' },
  { id: 'crop', label: 'Crop' },
];
const FITS: { id: 'contain' | 'cover'; label: string }[] = [
  { id: 'contain', label: 'Fit' },
  { id: 'cover', label: 'Fill' },
];

/** Resize and crop in one tool: Size picks the output shape, Crop trims the photo itself. */
export function ResizePanel() {
  const { sub, setSub } = useEditor();
  return (
    <>
      <SegmentedTabs value={sub} options={SUBS} onChange={setSub} />
      {sub === 'size' ? <SizeView /> : <CropView />}
    </>
  );
}

function SizeView() {
  const { doc, edit, preset, original, photoUri, sizeGroup, setSizeGroup, maxKB, setMaxKB, customOn } = useEditor();
  const slides = doc.slides;
  // A marketplace size that asks for a small file starts Compress at the closest limit, unless the user chose one.
  // A limit that only the previous size set goes away with it, so it never caps an unrelated export.
  const settleLimit = (p: SizePreset) => {
    if (customOn) return;
    const before = kbLimitFor(preset.maxKB, KB_LIMITS);
    const limit = kbLimitFor(p.maxKB, KB_LIMITS);
    if (maxKB === null || maxKB === before) setMaxKB(limit);
  };
  const choose = (p: SizePreset) => {
    edit({ presetId: p.id }, 'preset');
    settleLimit(p);
  };
  const originalPreset = resolvePreset({ ...doc, presetId: 'original' }, original);
  // A strip of Original-size slides has no bound, so Original turns the carousel off and keeps it off.
  const noSlides = preset.id === 'original';
  return (
    <>
      <View>
        <Label>Original size</Label>
        <View style={local.grid}>
          {original ? (
            <FormatCard
              preset={originalPreset}
              photoUri={photoUri}
              fit={doc.fit}
              selected={preset.id === 'original'}
              onPress={() => {
                edit({ ...originalSizePatch(doc), slides: 1 }, 'preset');
                settleLimit(originalPreset);
              }}
            />
          ) : null}
        </View>
        <Text style={[styles.hint, local.hintTop]}>
          {original
            ? `Your photo’s own size${original.scaled ? ', scaled down to stay under 17 megapixels' : ''}.`
            : 'Choose a photo to see its size.'}
        </Text>
      </View>
      <View>
        <Label>Photo in the frame</Label>
        <SegmentedTabs value={doc.fit} options={FITS} onChange={(fit) => edit({ fit }, 'fit')} />
      </View>
      <View>
        <Label>Fit to</Label>
        <ChipRow>
          {SIZE_GROUPS.map((g) => (
            <Chip key={g} label={g} selected={g === sizeGroup} onPress={() => setSizeGroup(g)} />
          ))}
        </ChipRow>
        <View style={[local.grid, local.gridTop]}>
          {sizesIn(sizeGroup).map((p) => (
            <FormatCard
              key={p.id}
              preset={p}
              photoUri={photoUri}
              fit={doc.fit}
              selected={p.id === preset.id}
              onPress={() => choose(p)}
            />
          ))}
        </View>
        {preset.maxKB ? (
          <Text style={[styles.hint, local.hintTop]}>
            {preset.name} asks for a file under {formatBytes(kbToBytes(preset.maxKB))}. Compress uses the closest limit unless you already set one.
          </Text>
        ) : null}
      </View>
      <Card title="Custom size">
        <Chip
          label={`Use ${doc.customW} × ${doc.customH} px`}
          selected={preset.id === 'custom'}
          onPress={() => edit({ presetId: 'custom' }, 'preset')}
          style={local.selfStart}
        />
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
              edit({ presetId: 'custom', customW: s.w, customH: s.h }, `custom-w-${Date.now()}`);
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
              edit({ presetId: 'custom', customW: s.w, customH: s.h }, `custom-h-${Date.now()}`);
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
            label="Swap width and height"
            selected={false}
            action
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
          Each side can be {CUSTOM_MIN} to {CUSTOM_MAX} px.
        </Text>
      </Card>
      <View>
        <Label>Carousel</Label>
        <View aria-disabled={noSlides} style={noSlides ? local.off : undefined}>
          <ChipRow>
            <Chip label="Off" selected={slides === 1} onPress={() => edit({ slides: 1 }, 'slides')} />
            {SLIDE_COUNTS.map((n) => (
              <Chip
                key={n}
                label={`${n} slides`}
                selected={slides === n}
                onPress={noSlides ? () => {} : () => edit({ slides: n }, 'slides')}
              />
            ))}
          </ChipRow>
        </View>
        {noSlides ? (
          <Text style={[styles.hint, local.hintTop]}>Carousels need a set size. Pick a size above to use slides.</Text>
        ) : null}
        {slides > 1 && (
          <Text style={[styles.hint, local.hintTop]}>
            Your photo flows across {slides} slides with no gaps, so swiping feels like one picture. Drag text
            and stickers onto any slide.
          </Text>
        )}
      </View>
      <Card title="Move the photo">
        <ZoomSlider />
        <View style={[styles.row, styles.gapTop]}>
          <Chip label="Centre photo" selected={false} action onPress={() => edit({ panX: 0, panY: 0 }, `pan-centre-${Date.now()}`)} />
        </View>
        <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
          Drag the photo to move it. Pinch or scroll to zoom. Moving only works where the photo is bigger than the
          frame: Fill, or Fit zoomed in.
        </Text>
      </Card>
    </>
  );
}

function CropView() {
  const { doc, edit, rotateBy } = useEditor();
  const [moreOpen, setMoreOpen] = useState(false);
  const featured = FEATURED_CROPS.map((f) => ({ ...f, ratio: CROPS.find((c) => c.id === f.id)?.ratio ?? null }));
  const featuredIds = new Set(FEATURED_CROPS.map((f) => f.id));
  const more = CROPS.filter((c) => !featuredIds.has(c.id));
  const choose = (id: string) => {
    edit({ crop: id, cropX: 0, cropY: 0 }, 'crop');
    setMoreOpen(false);
  };
  const chosenFromMore = more.some((c) => c.id === doc.crop);
  return (
    <>
      <Card title="Crop photo">
        <View style={styles.row}>
          {featured.map((c) => (
            <Chip key={c.id} label={c.label} sublabel={ratioText(c.ratio)} selected={doc.crop === c.id} onPress={() => choose(c.id)} />
          ))}
          <Chip label="More" selected={chosenFromMore} onPress={() => setMoreOpen(true)} />
        </View>
        <Modal visible={moreOpen} transparent animationType="fade" onRequestClose={() => setMoreOpen(false)}>
          <View style={local.drawerScrim}>
            <Pressable accessibilityLabel="Close more sizes" style={local.drawerBackdrop} onPress={() => setMoreOpen(false)} />
            <View style={local.drawer}>
              <View style={local.drawerHead}>
                <Text style={local.drawerTitle}>More sizes</Text>
                <IconButton icon="close" label="Close" tone="ghost" onPress={() => setMoreOpen(false)} />
              </View>
              <ScrollView contentContainerStyle={styles.row}>
                {more.map((c) => (
                  <Chip key={c.id} label={c.label} selected={doc.crop === c.id} onPress={() => choose(c.id)} />
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
        {doc.crop !== 'original' && (
          <>
            <SliderRow
              label="Move left / right"
              value={doc.cropX}
              min={-100}
              max={100}
              onChange={(cropX) => edit({ cropX }, 'crop-x')}
            />
            <SliderRow
              label="Move up / down"
              value={doc.cropY}
              min={-100}
              max={100}
              onChange={(cropY) => edit({ cropY }, 'crop-y')}
            />
          </>
        )}
        <ZoomSlider />
      </Card>
      <Card title="Rotate and flip">
        <View style={styles.row}>
          <Chip label="Rotate left" selected={false} action onPress={() => rotateBy(-90)} />
          <Chip label="Rotate right" selected={false} action onPress={() => rotateBy(90)} />
          <Chip label="Flip horizontally" selected={doc.flipH} onPress={() => edit({ flipH: !doc.flipH }, `flip-${Date.now()}`)} />
          <Chip label="Flip vertically" selected={doc.flipV} onPress={() => edit({ flipV: !doc.flipV }, `flip-${Date.now()}`)} />
        </View>
        <View style={[styles.row, styles.gapTop]}>
          <Chip
            label="Reset crop and rotation"
            selected={false}
            action
            onPress={() =>
              edit(
                { rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0 },
                `reset-crop-${Date.now()}`,
              )
            }
          />
        </View>
      </Card>
    </>
  );
}

/** "16:9" for a ratio, or nothing for Original and Match size, which have no fixed one. */
function ratioText(ratio: number | null): string | undefined {
  if (ratio === null) return undefined;
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const [w, h] = [Math.round(ratio * 1000), 1000];
  const d = gcd(w, h);
  return `${w / d}:${h / d}`;
}

const local = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  gridTop: { marginTop: Spacing.md },
  hintTop: { paddingBottom: 0, marginTop: Spacing.sm },
  selfStart: { alignSelf: 'flex-start' },
  off: { opacity: 0.45, pointerEvents: 'none' },
  drawerScrim: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' },
  drawerBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  drawer: {
    width: '70%',
    maxWidth: 420,
    backgroundColor: Colors.panel,
    borderTopLeftRadius: Radius.tile,
    borderBottomLeftRadius: Radius.tile,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  drawerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  drawerTitle: { color: Colors.cream, fontSize: 18, fontWeight: '700' },
});
