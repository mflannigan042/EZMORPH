import { StyleSheet, Text, View } from 'react-native';

import { FormatCard } from '@/components/FormatCard';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { SliderRow } from '@/components/SliderRow';
import { Chip, ChipRow, Label } from '@/components/ui';
import { CUSTOM_MAX, CUSTOM_MIN, KB_LIMITS, MAIN_PLATFORMS, sizesIn, type SizePreset } from '@/constants/presets';
import { Spacing } from '@/constants/theme';
import { MIN_SIDE, flipBox, parseBox, type CropBox } from '@/features/editor/cropBox';
import { CROPS, originalSizePatch } from '@/features/editor/doc';
import { useEditor, type ResizeSub } from '@/features/editor/EditorContext';
import { DPI_OPTIONS, SIZE_UNITS, setSide, swapSize } from '@/features/sizes/customSize';
import { kbLimitFor, resolvePreset } from '@/features/sizes/resolvePreset';
import { formatBytes, kbToBytes } from '@/features/sizes/targetSize';

import { Card, PhotoMoveSliders, SizeInput, styles, ZoomSlider } from './shared';

const SLIDE_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const SUBS: { id: ResizeSub; label: string }[] = [
  { id: 'size', label: 'Size' },
  { id: 'crop', label: 'Crop' },
];
/** Where Freeform starts: a little inside the photo, so the box and its corners are plain to see. */
const FIRST_BOX: CropBox = { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
const FITS: { id: 'contain' | 'cover'; label: string }[] = [
  { id: 'contain', label: 'Fit' },
  { id: 'cover', label: 'Fill' },
];

/** Resize and crop in one tool: Size picks the output shape, Crop trims the photo itself. */
export function ResizePanel() {
  const { sub, setSub, platformChosen } = useEditor();
  return (
    <>
      <SegmentedTabs value={sub} options={SUBS} onChange={setSub} />
      {sub === 'crop' ? <CropView /> : platformChosen ? <SizeView /> : <PlatformView />}
    </>
  );
}

/** The first Size panel: only which platform the photo is for. */
function PlatformView() {
  const { sizeGroup, choosePlatform, openPlatforms, setPlatformChosen } = useEditor();
  const inMore = sizeGroup !== 'Popular' && !MAIN_PLATFORMS.some((p) => p.group === sizeGroup);
  return (
    <>
      <View>
        <Label>Fit to</Label>
        <View style={styles.row}>
          {MAIN_PLATFORMS.map((p) => (
            <Chip key={p.group} label={p.label} selected={p.group === sizeGroup} onPress={() => choosePlatform(p.group)} />
          ))}
          <Chip label="More" sublabel={inMore ? sizeGroup : undefined} selected={inMore} onPress={openPlatforms} />
        </View>
      </View>
      <Chip label="Original, custom and popular sizes" selected={false} action onPress={() => setPlatformChosen(true)} style={local.selfStart} />
      <Carousel />
      <Card>
        <ZoomSlider />
        <PhotoMoveSliders />
      </Card>
    </>
  );
}

/** One photo spread over several slides. On the first panel, so it can be found without choosing a size. */
function Carousel() {
  const { doc, edit, preset } = useEditor();
  const { slides } = doc;
  // A strip of Original-size slides has no bound, so Original turns the carousel off and keeps it off.
  const noSlides = preset.id === 'original';
  return (
    <Card title="Carousel slides">
      <View aria-disabled={noSlides} style={noSlides ? local.off : undefined}>
        <ChipRow>
          <Chip label="Off" selected={slides === 1} onPress={() => edit({ slides: 1 }, 'slides')} />
          {SLIDE_COUNTS.map((n) => (
            <Chip key={n} label={String(n)} selected={slides === n} onPress={noSlides ? () => {} : () => edit({ slides: n }, 'slides')} />
          ))}
        </ChipRow>
      </View>
      {noSlides || slides > 1 ? (
        <Text style={[styles.hint, local.hintTop, { paddingBottom: 0 }]}>
          {noSlides
            ? 'Carousels need a set size. Pick an app or a size above to use slides.'
            : `Your photo flows across ${slides} slides with no gaps. Drag text and stickers onto any slide.`}
        </Text>
      ) : null}
    </Card>
  );
}

function SizeView() {
  const { doc, edit, preset, original, photoUri, sizeGroup, setPlatformChosen, maxKB, setMaxKB, customOn } = useEditor();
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
  return (
    <>
      <Chip label="‹ Platforms" selected={false} action onPress={() => setPlatformChosen(false)} style={local.selfStart} />
      <View>
        <Label>{`${MAIN_PLATFORMS.find((p) => p.group === sizeGroup)?.label ?? sizeGroup} sizes`}</Label>
        <View style={local.grid}>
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
      <Card title="Move the photo">
        <ZoomSlider />
        <PhotoMoveSliders />
        <View style={[styles.row, styles.gapTop]}>
          <Chip label="Centre photo" selected={false} action onPress={() => edit({ panX: 0, panY: 0 }, `pan-centre-${Date.now()}`)} />
        </View>
        <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
          Drag the photo or use the sliders to move it. Pinch or scroll to zoom. Moving only works where the photo is bigger than the
          frame: Fill, or Fit zoomed in.
        </Text>
      </Card>
    </>
  );
}

/** Where a box sits across the room it has, as the -100..100 the sliders use. */
const place = (start: number, side: number) => (side >= 1 ? 0 : Math.round((start / ((1 - side) / 2) - 1) * 100));
const placed = (v: number, side: number) => ((1 - side) / 2) * (1 + v / 100);

function CropView() {
  const { doc, edit, rotateBy, original, preset } = useEditor();
  const box = doc.crop === 'original' ? null : doc.cropBox;
  const setBox = (patch: Partial<CropBox>, key: string) => box && edit({ cropBox: parseBox({ ...box, ...patch }) }, key);
  return (
    <>
      <Card title="Crop photo">
        <Text style={styles.hint}>Drag the corners or sides of the box to crop any way you like. Drag inside it to move it.</Text>
        {doc.crop !== 'original' && doc.presetId !== 'original' && original ? (
          <View>
            <Chip
              label="Save just the cropped part"
              sublabel={`${original.width} × ${original.height} px`}
              selected={false}
              action
              onPress={() => edit({ ...originalSizePatch(doc), zoom: 1, panX: 0, panY: 0 }, `crop-size-${Date.now()}`)}
              style={local.selfStart}
            />
            <Text style={[styles.hint, local.hintTop, { paddingBottom: Spacing.sm }]}>
              Now it goes inside the {preset.width} × {preset.height} size you picked.
            </Text>
          </View>
        ) : null}
        <View style={styles.row}>
          {CROPS.map((c) => (
            <Chip
              key={c.id}
              label={c.label}
              selected={doc.crop === c.id}
              onPress={() => edit({ crop: c.id, cropX: 0, cropY: 0, cropBox: c.id === 'free' ? (box ?? FIRST_BOX) : null }, `crop-${Date.now()}`)}
            />
          ))}
        </View>
        {doc.crop === 'free' && box ? (
          <>
            <SliderRow label="Crop width" value={box.w * 100} min={MIN_SIDE * 100} max={100} unit="%" onChange={(v) => setBox({ w: v / 100 }, 'crop-w')} />
            <SliderRow label="Crop height" value={box.h * 100} min={MIN_SIDE * 100} max={100} unit="%" onChange={(v) => setBox({ h: v / 100 }, 'crop-h')} />
          </>
        ) : null}
        {doc.crop !== 'original' && (
          <>
            <SliderRow
              label="Move left / right"
              value={box ? place(box.x, box.w) : doc.cropX}
              min={-100}
              max={100}
              onChange={(v) => (box ? setBox({ x: placed(v, box.w) }, 'crop-x') : edit({ cropX: v }, 'crop-x'))}
            />
            <SliderRow
              label="Move up / down"
              value={box ? place(box.y, box.h) : doc.cropY}
              min={-100}
              max={100}
              onChange={(v) => (box ? setBox({ y: placed(v, box.h) }, 'crop-y') : edit({ cropY: v }, 'crop-y'))}
            />
          </>
        )}
      </Card>
      <Card title="Rotate and flip">
        <View style={styles.row}>
          <Chip label="Rotate left" selected={false} action onPress={() => rotateBy(-90)} />
          <Chip label="Rotate right" selected={false} action onPress={() => rotateBy(90)} />
          <Chip label="Flip horizontally" selected={doc.flipH} onPress={() => edit({ flipH: !doc.flipH, cropBox: doc.cropBox && flipBox(doc.cropBox, 'h') }, `flip-${Date.now()}`)} />
          <Chip label="Flip vertically" selected={doc.flipV} onPress={() => edit({ flipV: !doc.flipV, cropBox: doc.cropBox && flipBox(doc.cropBox, 'v') }, `flip-${Date.now()}`)} />
        </View>
        <View style={[styles.row, styles.gapTop]}>
          <Chip
            label="Reset crop and rotation"
            selected={false}
            action
            onPress={() =>
              edit(
                { rotation: 0, flipH: false, flipV: false, crop: 'original', cropBox: null, cropX: 0, cropY: 0 },
                `reset-crop-${Date.now()}`,
              )
            }
          />
        </View>
      </Card>
    </>
  );
}

const local = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  hintTop: { paddingBottom: 0, marginTop: Spacing.sm },
  selfStart: { alignSelf: 'flex-start' },
  off: { opacity: 0.45, pointerEvents: 'none' },
});
