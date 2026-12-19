import { Canvas, ImageFormat, Skia, drawAsImage, type SkImage } from '@shopify/react-native-skia';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SliderRow } from '@/components/SliderRow';
import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { ALL_SIZES, BORDER_COLORS, SIZE_PRESETS, type SizePreset } from '@/constants/presets';
import { Colors, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { pickPhotos, type PickedPhoto } from '@/features/batch/pickPhotos';
import { CollageScene, type CellView } from '@/features/collage/CollageScene';
import { MAX_PHOTOS, MIN_PHOTOS, cellAt, cellRects, layoutById, layoutsFor, type CollageLayout } from '@/features/collage/collage';
import { aiResultUri } from '@/features/ai/resultUri';
import { DEFAULT_QUALITY, EXPORT_FORMATS, FORMAT_ORDER, MIN_QUALITY, type ExportFormat } from '@/features/editor/exportFormat';
import { saveAndShare } from '@/features/editor/saveImage';
import { setPendingPhoto } from '@/features/import/pending';
import { SizePicker } from '@/features/sizes/SizePicker';
import { reportError } from '@/lib/monitoring';

const FLAT: CellView = { zoom: 1, panX: 0, panY: 0 };
const SQUARE = ALL_SIZES.find((p) => p.width === 1080 && p.height === 1080) ?? SIZE_PRESETS[0];

/** Loads each photo once and keeps the decoded pictures by address. */
function useSkImages(uris: string[]): Record<string, SkImage> {
  const [images, setImages] = useState<Record<string, SkImage>>({});
  const key = uris.join('|');
  useEffect(() => {
    let alive = true;
    for (const uri of uris) {
      if (images[uri]) continue;
      Skia.Data.fromURI(uri)
        .then((data) => {
          const image = Skia.Image.MakeImageFromEncoded(data);
          if (image && alive) setImages((m) => ({ ...m, [uri]: image }));
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
    // `images` is read only to skip photos that are already loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return images;
}

/** A tiny picture of a layout, for choosing between them. */
function LayoutThumb({ layout, selected, onPress }: { layout: CollageLayout; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${layout.name}, ${layout.count} photos`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.layoutBtn, selected && styles.layoutBtnOn]}>
      <View style={styles.layoutBox}>
        {layout.cells.map((c, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: `${c.x * 100}%`,
              top: `${c.y * 100}%`,
              width: `${c.w * 100}%`,
              height: `${c.h * 100}%`,
              padding: 1,
            }}>
            <View style={[styles.layoutCell, selected && { backgroundColor: Colors.emberHot }]} />
          </View>
        ))}
      </View>
    </Pressable>
  );
}

/**
 * Collage: pick 2 to 9 photos, choose a layout, adjust spacing, corners and background, and save it at any
 * destination size, or open it in the editor to keep going. The same scene draws the preview and the file.
 */
export default function Collage() {
  const router = useRouter();
  const { width: winW } = useWindowDimensions();
  const [slots, setSlots] = useState<(PickedPhoto | null)[]>(() => Array(MAX_PHOTOS).fill(null));
  const [views, setViews] = useState<CellView[]>(() => Array(MAX_PHOTOS).fill(FLAT));
  const [count, setCount] = useState(4);
  const [layoutId, setLayoutId] = useState(layoutsFor(4)[0].id);
  const [gap, setGap] = useState(3);
  const [margin, setMargin] = useState(3);
  const [radius, setRadius] = useState(0);
  const [background, setBackground] = useState<string>('#FFFFFF');
  const [selected, setSelected] = useState<number | null>(null);
  const [preset, setPreset] = useState<SizePreset>(SQUARE);
  const [format, setFormat] = useState<ExportFormat>('jpg');
  const [quality, setQuality] = useState(DEFAULT_QUALITY);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const layout = layoutById(layoutId);
  const uris = useMemo(() => slots.slice(0, count).flatMap((s) => (s ? [s.uri] : [])), [slots, count]);
  const loaded = useSkImages(uris);
  const images = slots.slice(0, count).map((s) => (s ? (loaded[s.uri] ?? null) : null));

  const back = () => (router.canGoBack() ? router.back() : router.replace('/editor'));
  const fmt = EXPORT_FORMATS[format];

  // Preview size: the output's shape, as large as fits.
  const boxW = Math.min(winW - 2 * Spacing.lg, 520);
  const k = Math.min(boxW / preset.width, 420 / preset.height);
  const pw = Math.max(1, Math.round(preset.width * k));
  const ph = Math.max(1, Math.round(preset.height * k));

  const setCountAndLayout = (n: number) => {
    setCount(n);
    if (layout.count !== n) setLayoutId(layoutsFor(n)[0].id);
    setSelected(null);
  };

  const fill = async (index: number | null) => {
    setStatus(null);
    try {
      const empty = slots.map((s, i) => (s ? -1 : i)).filter((i) => i >= 0);
      const want = index === null ? MAX_PHOTOS - slots.filter(Boolean).length : 1;
      const r = await pickPhotos(Math.max(1, want));
      if (r.skipped.length > 0) setStatus(`Skipped: ${r.skipped.slice(0, 2).join('; ')}`);
      if (r.photos.length === 0) return;
      const next = [...slots];
      const nextViews = [...views];
      if (index !== null) {
        next[index] = r.photos[0];
        nextViews[index] = FLAT;
      } else {
        r.photos.forEach((p, i) => {
          if (empty[i] === undefined) return;
          next[empty[i]] = p;
          nextViews[empty[i]] = FLAT;
        });
        const filled = Math.min(MAX_PHOTOS, Math.max(MIN_PHOTOS, next.filter(Boolean).length));
        if (filled > count) setCountAndLayout(filled);
      }
      setSlots(next);
      setViews(nextViews);
    } catch (err) {
      reportError(err, 'storage', { step: 'collage-pick' });
      setStatus('The photos couldn’t be opened. Please try again.');
    }
  };

  const rects = cellRects(layout, pw, ph, (Math.min(pw, ph) * gap) / 100, (Math.min(pw, ph) * margin) / 100);
  const onTap = (x: number, y: number) => {
    const i = cellAt(rects, x, y);
    if (i < 0) return setSelected(null);
    if (!slots[i]) void fill(i);
    else setSelected(i);
  };

  const patchView = (patch: Partial<CellView>) => {
    if (selected === null) return;
    setViews((all) => all.map((v, i) => (i === selected ? { ...v, ...patch } : v)));
  };

  const scene = (w: number, h: number, withSelection: boolean) => (
    <CollageScene
      layout={layout}
      width={w}
      height={h}
      images={images}
      views={views}
      gap={gap}
      margin={margin}
      radius={radius}
      background={background}
      selected={withSelection ? selected : null}
      placeholder={Colors.raised}
      highlight={Colors.emberHot}
    />
  );

  const filledCount = slots.slice(0, count).filter(Boolean).length;
  const ready = filledCount > 0 && images.every((img, i) => !slots[i] || img);

  const render = async (f: ExportFormat, q: number) => {
    const out = await drawAsImage(scene(preset.width, preset.height, false), { width: preset.width, height: preset.height });
    if (!out) throw new Error('Drawing failed');
    const b64 = out.encodeToBase64(ImageFormat[EXPORT_FORMATS[f].skia], EXPORT_FORMATS[f].lossy ? q : 100);
    if (!b64) throw new Error('The file couldn’t be made');
    return b64;
  };

  const save = async () => {
    if (busy || !ready) return;
    setBusy(true);
    setStatus(null);
    try {
      const b64 = await render(format, quality);
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
      const r = await saveAndShare(b64, `EZMorph-collage-${preset.id}-${stamp}.${fmt.ext}`, format);
      setStatus(`${r.message} ${preset.width} × ${preset.height}, ${fmt.label}.`);
    } catch (err) {
      reportError(err, 'export', { stage: 'collage' });
      setStatus('The collage couldn’t be saved. Try a smaller size or another format.');
    } finally {
      setBusy(false);
    }
  };

  const editFurther = async () => {
    if (busy || !ready) return;
    setBusy(true);
    setStatus(null);
    try {
      const uri = await aiResultUri(await render('jpg', 95), 'image/jpeg');
      setPendingPhoto(uri);
      router.dismissTo('/editor');
    } catch (err) {
      reportError(err, 'export', { stage: 'collage' });
      setStatus('The collage couldn’t be opened in the editor. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView role="main" style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.head}>
        <Text style={styles.title}>Collage</Text>
        <Button label="Back to editor" variant="ghost" onPress={back} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.row}>
          <Button label={filledCount ? 'Add photos' : 'Choose photos'} onPress={() => fill(null)} disabled={busy} />
          {filledCount > 0 ? <Chip label="Clear all" selected={false} onPress={() => { setSlots(Array(MAX_PHOTOS).fill(null)); setViews(Array(MAX_PHOTOS).fill(FLAT)); setSelected(null); }} /> : null}
        </View>
        <Text style={styles.hint}>
          {filledCount === 0
            ? `Choose ${MIN_PHOTOS} to ${MAX_PHOTOS} photos. They stay on this device.`
            : 'Tap a photo to move or zoom it, or an empty square to add one.'}
        </Text>

        <View style={styles.stage}>
          <View
            accessibilityLabel="Collage preview. Tap a photo to select it, or use the photo buttons below."
            onStartShouldSetResponder={() => true}
            onResponderRelease={(e) => onTap(e.nativeEvent.locationX, e.nativeEvent.locationY)}
            style={{ width: pw, height: ph }}>
            <Canvas style={{ width: pw, height: ph }}>{scene(pw, ph, true)}</Canvas>
          </View>
        </View>

        {filledCount > 0 ? (
          <>
            <Label>Adjust a photo</Label>
            <ChipRow>
              {layout.cells.map((_, i) => (
                <Chip
                  key={i}
                  label={slots[i] ? `Photo ${i + 1}` : `Add photo ${i + 1}`}
                  selected={selected === i}
                  onPress={() => (slots[i] ? setSelected(i) : fill(i))}
                />
              ))}
            </ChipRow>
          </>
        ) : null}
        {selected !== null && slots[selected] ? (
          <View style={styles.panel}>
            <Label>Selected photo</Label>
            <ChipRow>
              <Chip label="Replace" selected={false} onPress={() => fill(selected)} />
              <Chip
                label="Remove"
                selected={false}
                onPress={() => {
                  setSlots((all) => all.map((s, i) => (i === selected ? null : s)));
                  setViews((all) => all.map((v, i) => (i === selected ? FLAT : v)));
                  setSelected(null);
                }}
              />
              <Chip label="Reset position" selected={false} onPress={() => patchView(FLAT)} />
            </ChipRow>
            <SliderRow label="Zoom" value={views[selected].zoom * 100} min={100} max={300} unit="%" onChange={(v) => patchView({ zoom: v / 100 })} />
            <SliderRow label="Move left / right" value={views[selected].panX * 100} min={-100} max={100} onChange={(v) => patchView({ panX: v / 100 })} />
            <SliderRow label="Move up / down" value={views[selected].panY * 100} min={-100} max={100} onChange={(v) => patchView({ panY: v / 100 })} />
          </View>
        ) : null}

        <Label style={styles.gap}>Photos in the collage</Label>
        <ChipRow>
          {Array.from({ length: MAX_PHOTOS - MIN_PHOTOS + 1 }, (_, i) => MIN_PHOTOS + i).map((n) => (
            <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCountAndLayout(n)} />
          ))}
        </ChipRow>
        <Label style={styles.gap}>Layout</Label>
        <View style={styles.layouts}>
          {layoutsFor(count).map((l) => (
            <LayoutThumb key={l.id} layout={l} selected={l.id === layoutId} onPress={() => setLayoutId(l.id)} />
          ))}
        </View>
        <Text style={styles.hint}>{layout.name}</Text>

        <SliderRow label="Space between photos" value={gap} min={0} max={12} unit="%" onChange={(v) => setGap(Math.round(v))} />
        <SliderRow label="Space around the edge" value={margin} min={0} max={12} unit="%" onChange={(v) => setMargin(Math.round(v))} />
        <SliderRow label="Rounded corners" value={radius} min={0} max={50} unit="%" onChange={(v) => setRadius(Math.round(v))} />
        <Label style={styles.gap}>Background</Label>
        <View style={styles.swatches}>
          {BORDER_COLORS.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityLabel={`Background color ${c}`}
              accessibilityState={{ selected: background === c }}
              onPress={() => setBackground(c)}
              style={[styles.swatch, { backgroundColor: c }, background === c && styles.swatchOn]}
            />
          ))}
        </View>

        <Label style={styles.gap}>Size</Label>
        <SizePicker selectedId={preset.id} onSelect={setPreset} />
        <Text style={styles.hint}>
          {preset.name}: {preset.width} × {preset.height}
        </Text>
        <Label>File</Label>
        <ChipRow>
          {FORMAT_ORDER.map((f) => (
            <Chip key={f} label={EXPORT_FORMATS[f].label} selected={format === f} onPress={() => setFormat(f)} />
          ))}
        </ChipRow>
        {fmt.lossy ? <SliderRow label="Quality" value={quality} min={MIN_QUALITY} max={100} unit="%" onChange={(v) => setQuality(Math.round(v))} /> : null}

        <View style={styles.go}>
          <Button label={busy ? 'Working…' : 'Save collage'} onPress={save} disabled={busy || !ready} />
          <Button label="Edit further" variant="ghost" onPress={editFurther} disabled={busy || !ready} />
        </View>
        {status ? (
          <Text style={styles.status} accessibilityLiveRegion="polite">
            {status}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  title: { ...Type.title, color: Colors.cream },
  body: { padding: Spacing.lg, width: '100%', maxWidth: MaxContentWidth + 160, alignSelf: 'center', paddingBottom: Spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  hint: { color: Colors.muted, fontSize: 12, paddingVertical: Spacing.sm },
  stage: { alignItems: 'center', paddingVertical: Spacing.md },
  panel: { backgroundColor: Colors.panel, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.line, padding: Spacing.md },
  gap: { marginTop: Spacing.lg },
  layouts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  layoutBtn: { width: 56, height: 56, borderRadius: Radius.sm, borderWidth: 1, borderColor: Colors.edge, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.raised },
  layoutBtnOn: { borderColor: Colors.emberHot, backgroundColor: Colors.selected },
  layoutBox: { width: 36, height: 36 },
  layoutCell: { flex: 1, backgroundColor: Colors.muted, borderRadius: 2 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  swatch: { width: 44, height: 44, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.edge },
  swatchOn: { borderWidth: 3, borderColor: Colors.emberHot },
  go: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xl, flexWrap: 'wrap' },
  status: { color: Colors.cream, lineHeight: 20, paddingTop: Spacing.sm },
});
