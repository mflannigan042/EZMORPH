import { ImageFormat, Skia, drawAsImage, useFonts, type SkImage } from '@shopify/react-native-skia';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SliderRow } from '@/components/SliderRow';
import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { SIZE_PRESETS, type SizePreset } from '@/constants/presets';
import { Colors, MaxContentWidth, Radius, Spacing, Type } from '@/constants/theme';
import { describeBatch, LONGEST_SIDES, MAX_BATCH, outputSize, type BatchOutcome, type BatchSize } from '@/features/batch/batchRules';
import { pickPhotos, type PickedPhoto } from '@/features/batch/pickPhotos';
import { createBatchSaver } from '@/features/batch/saveBatch';
import { uniqueName } from '@/features/batch/zip';
import { EditorScene, type EditState } from '@/features/editor/EditorCanvas';
import { DEFAULT_QUALITY, EXPORT_FORMATS, FORMAT_ORDER, MIN_QUALITY, needsWhiteFill, type ExportFormat } from '@/features/editor/exportFormat';
import { FONT_SOURCES } from '@/features/editor/fonts';
import { LOOKS, NO_ADJUSTMENTS, buildMatrix, looksIn } from '@/features/editor/looks';
import { SizePicker } from '@/features/sizes/SizePicker';
import { base64Bytes, formatBytes, formatKB, kbToBytes, searchQualityAsync } from '@/features/sizes/targetSize';
import { KB_LIMITS } from '@/constants/presets';
import { reportError } from '@/lib/monitoring';

/** Thrown when Stop is pressed. Not an error. */
class Stopped extends Error {}

type Mode = 'destination' | 'scale';

/** Edit settings for batch photos: no zoom or rotation, just the chosen fit, background and look. */
function batchState(fit: EditState['fit'], background: EditState['background'], matrix: number[]): EditState {
  return {
    fit,
    zoom: 1,
    panX: 0,
    panY: 0,
    background,
    color: '#FFFFFF',
    padding: 0,
    radius: 0,
    shadow: false,
    frame: 'none',
    frameColor: '#FFFFFF',
    matrix,
    vignette: 0,
    sharpen: 0,
    clarity: 0,
    grain: 0,
    layers: [],
    rotation: 0,
    flipH: false,
    flipV: false,
    crop: null,
    cropX: 0,
    cropY: 0,
    slides: 1,
  };
}

const LOOK_CHOICES = [LOOKS[0], ...looksIn('Classic').filter((l) => l.id !== 'original')];

/**
 * Batch: pick up to 50 photos, choose one destination size (or keep each photo's shape), a format and a file-size
 * limit, and every photo is made the same way. Phones save each to the photo library; the web downloads one ZIP.
 * Everything happens on the device, so photos are never uploaded.
 */
export default function Batch() {
  const router = useRouter();
  const fonts = useFonts(FONT_SOURCES);
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [mode, setMode] = useState<Mode>('destination');
  const [preset, setPreset] = useState<SizePreset>(SIZE_PRESETS[0]);
  const [longest, setLongest] = useState<number | null>(2048);
  const [fit, setFit] = useState<EditState['fit']>('cover');
  const [background, setBackground] = useState<EditState['background']>('blur');
  const [lookId, setLookId] = useState('original');
  const [format, setFormat] = useState<ExportFormat>('jpg');
  const [quality, setQuality] = useState(DEFAULT_QUALITY);
  const [maxKB, setMaxKB] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ index: number; total: number } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const stop = useRef(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/editor'));
  const fmt = EXPORT_FORMATS[format];
  const size: BatchSize = mode === 'destination' ? { kind: 'destination', width: preset.width, height: preset.height } : { kind: 'scale', longest };

  const choose = async () => {
    setStatus(null);
    try {
      const r = await pickPhotos(MAX_BATCH - photos.length);
      if (r.photos.length > 0) setPhotos((p) => [...p, ...r.photos].slice(0, MAX_BATCH));
      if (r.skipped.length > 0) setStatus(`Skipped: ${r.skipped.slice(0, 3).join('; ')}${r.skipped.length > 3 ? '…' : ''}`);
    } catch (err) {
      reportError(err, 'storage', { step: 'batch-pick' });
      setStatus('The photos couldn’t be opened. Please try again.');
    }
  };

  const run = async () => {
    if (busy || photos.length === 0) return;
    stop.current = false;
    setBusy(true);
    setStatus(null);
    const outcome: BatchOutcome = { done: 0, failed: [], canceled: false, total: photos.length };
    const saver = createBatchSaver(format);
    const used = new Set<string>();
    const matrix = buildMatrix(lookId, NO_ADJUSTMENTS);
    const base = batchState(fit, background, matrix);
    try {
      for (let i = 0; i < photos.length; i++) {
        const photo = photos[i];
        setProgress({ index: i + 1, total: photos.length });
        // Let the screen update (and Stop be heard) between photos.
        await new Promise<void>((r) => setTimeout(r, 0));
        if (stop.current) throw new Stopped();
        let image: SkImage | null = null;
        try {
          const data = await Skia.Data.fromURI(photo.uri);
          image = Skia.Image.MakeImageFromEncoded(data);
          if (!image) throw new Error('This photo couldn’t be read.');
          const out = outputSize(size, image.width(), image.height());
          const state = needsWhiteFill(background, format) ? { ...base, background: 'color' as const, color: '#FFFFFF' } : base;
          const drawn = await drawAsImage(<EditorScene image={image} width={out.width} height={out.height} state={state} fonts={fonts} />, out);
          if (!drawn) throw new Error('Drawing failed.');
          const skia = ImageFormat[fmt.skia];
          let b64: string;
          if (!fmt.lossy) b64 = drawn.encodeToBase64(skia, 100);
          else if (maxKB) {
            const r = await searchQualityAsync((q) => base64Bytes(drawn.encodeToBase64(skia, q)), kbToBytes(maxKB), {
              start: quality,
              floor: Math.min(MIN_QUALITY, quality),
            });
            b64 = drawn.encodeToBase64(skia, r.quality);
            if (!r.ok) throw new Error(`Couldn’t get under ${formatKB(maxKB)}; the smallest was ${formatBytes(base64Bytes(b64))}. Choose a smaller size.`);
          } else b64 = drawn.encodeToBase64(skia, quality);
          if (!b64) throw new Error('The file couldn’t be made.');
          const suffix = mode === 'destination' ? `-${out.width}x${out.height}` : '';
          await saver.add({ base64: b64, fileName: uniqueName(photo.name, fmt.ext, used, suffix) });
          outcome.done++;
        } catch (err) {
          if (err instanceof Stopped) throw err;
          reportError(err, 'export', { stage: 'batch' });
          outcome.failed.push({ name: photo.name, reason: err instanceof Error ? err.message : 'It didn’t work.' });
        } finally {
          image?.dispose?.();
        }
      }
    } catch (err) {
      if (err instanceof Stopped) outcome.canceled = true;
      else {
        reportError(err, 'export', { stage: 'batch-save' });
        outcome.failed.push({ name: 'Saving', reason: err instanceof Error ? err.message : 'It didn’t work.' });
      }
    }
    try {
      const saved = await saver.finish();
      setStatus(describeBatch(outcome, saved.saved ? (saved.message.startsWith('Downloaded') ? 'in your downloads' : 'in your photos') : 'not saved'));
    } catch (err) {
      reportError(err, 'export', { stage: 'batch-save' });
      setStatus('The photos were made but couldn’t be saved. Please try again.');
    }
    setProgress(null);
    setBusy(false);
  };

  return (
    <SafeAreaView role="main" style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.head}>
        <Text style={styles.title}>Batch</Text>
        <Button label="Back to editor" variant="ghost" onPress={back} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.note}>
          Make up to {MAX_BATCH} photos the same size, format and look in one go. They are processed on this device and never uploaded.
        </Text>

        <Label>1. Photos</Label>
        <View style={styles.row}>
          <Button label={photos.length ? 'Add more photos' : 'Choose photos'} onPress={choose} disabled={busy || photos.length >= MAX_BATCH} />
          {photos.length > 0 ? <Chip label="Clear all" selected={false} onPress={() => setPhotos([])} /> : null}
        </View>
        <Text style={styles.hint}>
          {photos.length === 0 ? 'Nothing chosen yet.' : `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'} chosen.`}
        </Text>
        {photos.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.thumbs}>
            {photos.map((p, i) => (
              <Pressable
                key={`${p.uri}-${i}`}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${p.name}`}
                disabled={busy}
                onPress={() => setPhotos((all) => all.filter((_, j) => j !== i))}
                style={styles.thumb}>
                <Image source={{ uri: p.uri }} style={styles.thumbImg} resizeMode="cover" />
                <Text style={styles.thumbX}>Remove</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <Label style={styles.gap}>2. Size</Label>
        <ChipRow>
          <Chip label="Pick a destination" selected={mode === 'destination'} onPress={() => setMode('destination')} />
          <Chip label="Keep each photo’s shape" selected={mode === 'scale'} onPress={() => setMode('scale')} />
        </ChipRow>
        {mode === 'destination' ? (
          <>
            <SizePicker selectedId={preset.id} onSelect={setPreset} />
            <Text style={styles.hint}>
              Every photo becomes {preset.width} × {preset.height}.
            </Text>
            <Label>How the photo fits</Label>
            <ChipRow>
              <Chip label="Fill frame" selected={fit === 'cover'} onPress={() => setFit('cover')} />
              <Chip label="No crop" selected={fit === 'contain'} onPress={() => setFit('contain')} />
              <Chip label="Stretch" selected={fit === 'stretch'} onPress={() => setFit('stretch')} />
            </ChipRow>
            {fit === 'contain' ? (
              <>
                <Label>Behind the photo</Label>
                <ChipRow>
                  <Chip label="Blur" selected={background === 'blur'} onPress={() => setBackground('blur')} />
                  <Chip label="White" selected={background === 'color'} onPress={() => setBackground('color')} />
                  <Chip label="Transparent" selected={background === 'transparent'} onPress={() => setBackground('transparent')} />
                </ChipRow>
              </>
            ) : null}
          </>
        ) : (
          <>
            <Label>Longest side</Label>
            <ChipRow>
              <Chip label="Original" selected={longest === null} onPress={() => setLongest(null)} />
              {LONGEST_SIDES.map((n) => (
                <Chip key={n} label={`${n} px`} selected={longest === n} onPress={() => setLongest(n)} />
              ))}
            </ChipRow>
            <Text style={styles.hint}>Each photo keeps its own shape. Use this to shrink, enlarge, convert or compress a whole folder.</Text>
          </>
        )}

        <Label style={styles.gap}>3. Look (optional)</Label>
        <ChipRow>
          {LOOK_CHOICES.map((l) => (
            <Chip key={l.id} label={l.id === 'original' ? 'None' : l.name} selected={lookId === l.id} onPress={() => setLookId(l.id)} />
          ))}
        </ChipRow>

        <Label style={styles.gap}>4. File</Label>
        <ChipRow>
          {FORMAT_ORDER.map((f) => (
            <Chip key={f} label={EXPORT_FORMATS[f].label} selected={format === f} onPress={() => setFormat(f)} />
          ))}
        </ChipRow>
        {fmt.lossy ? (
          <>
            <SliderRow label="Quality" value={quality} min={MIN_QUALITY} max={100} unit="%" onChange={(v) => setQuality(Math.round(v))} />
            <Label style={styles.gap}>Largest file size</Label>
            <ChipRow>
              <Chip label="No limit" selected={maxKB === null} onPress={() => setMaxKB(null)} />
              {KB_LIMITS.map((k) => (
                <Chip key={k} label={formatKB(k)} selected={maxKB === k} onPress={() => setMaxKB(k)} />
              ))}
            </ChipRow>
          </>
        ) : (
          <Text style={styles.hint}>PNG keeps every pixel, so it has no quality or file-size limit.</Text>
        )}

        <View style={styles.go}>
          <Button
            label={busy ? `Making photo ${progress?.index ?? 1} of ${progress?.total ?? photos.length}…` : `Make ${photos.length || ''} ${photos.length === 1 ? 'photo' : 'photos'}`.replace('  ', ' ')}
            onPress={run}
            disabled={busy || photos.length === 0}
          />
          {busy ? <Chip label="Stop" selected={false} onPress={() => (stop.current = true)} /> : null}
        </View>
        <Text style={styles.hint}>
          {Platform.OS === 'web'
            ? 'The photos are put in one ZIP file and downloaded.'
            : 'Each photo is saved to your photo library as it’s made.'}
        </Text>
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
  note: { color: Colors.muted, lineHeight: 20, paddingBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  gap: { marginTop: Spacing.lg },
  hint: { color: Colors.muted, fontSize: 12, paddingVertical: Spacing.sm },
  thumbs: { gap: Spacing.sm, paddingBottom: Spacing.sm },
  thumb: { width: 84, height: 84, borderRadius: Radius.sm, overflow: 'hidden', backgroundColor: Colors.panel, justifyContent: 'flex-end' },
  thumbImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  thumbX: { color: Colors.cream, fontSize: 11, fontWeight: '700', textAlign: 'center', backgroundColor: 'rgba(12,19,24,0.75)', paddingVertical: 3 },
  go: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xl, flexWrap: 'wrap' },
  status: { color: Colors.cream, lineHeight: 20, paddingTop: Spacing.sm },
});
