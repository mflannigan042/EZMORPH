import Slider from '@react-native-community/slider';
import { ImageFormat, drawAsImage, useImage, useTypeface, type SkImage, type SkTypeface } from '@shopify/react-native-skia';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Chip, Label, Wordmark } from '@/components/ui';
import { BORDER_COLORS, CUSTOM_MAX, CUSTOM_MIN, SIZE_PRESETS, type SizePreset } from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';
import {
  EditorCanvas,
  EditorScene,
  SlideScene,
  type Background,
  type Caption,
  type EditState,
  type FitMode,
  type Rotation,
} from '@/features/editor/EditorCanvas';
import { CAPTION_COLORS, CAPTION_FONTS } from '@/features/editor/fonts';
import { LOOKS, NO_ADJUSTMENTS, buildMatrix, type Adjustments } from '@/features/editor/looks';
import { saveAndShare, saveAndShareMany } from '@/features/editor/saveImage';
import { useHistory } from '@/features/editor/useHistory';
import { createProject, loadProject, saveProject } from '@/features/projects/store';
import { useSession } from '@/lib/session';

const SAMPLE = require('@/assets/images/sample.jpg');

type Tab = 'size' | 'crop' | 'border' | 'filter' | 'text' | 'ai';
const TABS: { id: Tab; label: string }[] = [
  { id: 'size', label: 'Size' },
  { id: 'crop', label: 'Crop' },
  { id: 'border', label: 'Border' },
  { id: 'filter', label: 'Filter' },
  { id: 'text', label: 'Text' },
  { id: 'ai', label: 'AI' },
];

const NO_CAPTION: Caption = {
  text: '',
  fontId: 'lexend',
  size: 7,
  color: '#FFFFFF',
  outline: false,
  shadow: true,
  position: 'bottom',
};

const CROPS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '1:1', label: 'Square', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

/** Everything the user can change, kept together so undo and redo cover all of it. */
type Doc = {
  presetId: string;
  customW: number;
  customH: number;
  fit: FitMode;
  zoom: number;
  background: Background;
  color: string;
  padding: number;
  radius: number;
  shadow: boolean;
  look: string;
  adj: Adjustments;
  caption: Caption;
  rotation: Rotation;
  flipH: boolean;
  flipV: boolean;
  crop: string;
  cropX: number;
  cropY: number;
  /** 1 for a single photo; 2..10 for a carousel of that many slides. */
  slides: number;
};

const START: Doc = {
  presetId: SIZE_PRESETS[0].id,
  customW: 1080,
  customH: 1080,
  fit: 'contain',
  zoom: 1,
  background: 'blur',
  color: BORDER_COLORS[0],
  padding: 6,
  radius: 0,
  shadow: true,
  look: 'original',
  adj: NO_ADJUSTMENTS,
  caption: NO_CAPTION,
  rotation: 0,
  flipH: false,
  flipV: false,
  crop: 'original',
  cropX: 0,
  cropY: 0,
  slides: 1,
};

const SLIDE_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Autosave waits this long after the last change. */
const SAVE_DELAY_MS = 600;
/** Longest side of a project's preview thumbnail, in pixels. */
const THUMB_PX = 360;

/** Saved settings over today's defaults, so projects saved by older versions still open. */
function restoreDoc(saved: unknown): Doc {
  if (!saved || typeof saved !== 'object') return START;
  const s = saved as Partial<Doc>;
  return { ...START, ...s, adj: { ...NO_ADJUSTMENTS, ...s.adj }, caption: { ...NO_CAPTION, ...s.caption } };
}

/** A small JPG of the whole edit (all slides), as a data URI, for the Projects list. */
async function makeThumb(
  image: SkImage,
  width: number,
  height: number,
  state: EditState,
  typeface: SkTypeface | null,
): Promise<string | null> {
  const s = THUMB_PX / Math.max(width, height);
  const w = Math.max(1, Math.round(width * s));
  const h = Math.max(1, Math.round(height * s));
  const img = await drawAsImage(<EditorScene image={image} width={w} height={h} state={state} typeface={typeface} />, {
    width: w,
    height: h,
  });
  return img ? `data:image/jpeg;base64,${img.encodeToBase64(ImageFormat.JPEG, 70)}` : null;
}

const clampSize = (n: number) => Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(n) || CUSTOM_MIN));

export default function Editor() {
  const router = useRouter();
  const params = useLocalSearchParams<{ project?: string }>();
  const { user } = useSession();
  const owner = user?.id ?? null;
  const [source, setSource] = useState<string | number>(SAMPLE);
  const image = useImage(source);
  // The image that was showing when a new photo was chosen. Until a different one
  // has loaded, autosave waits, so a new project never gets the old photo's thumbnail.
  const [staleImage, setStaleImage] = useState<SkImage | null>(null);
  const imageReady = image !== null && image !== staleImage;
  const [projectId, setProjectId] = useState<string | null>(null);

  const history = useHistory<Doc>(START);
  const doc = history.value;
  const edit = history.update;
  const { undo, redo, reset } = history;
  const [tab, setTab] = useState<Tab>('size');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  // One hook per bundled font (the list is fixed, so hook order never changes).
  const typefaces = {
    lexend: useTypeface(CAPTION_FONTS[0].source),
    bebas: useTypeface(CAPTION_FONTS[1].source),
    playfair: useTypeface(CAPTION_FONTS[2].source),
    pacifico: useTypeface(CAPTION_FONTS[3].source),
  };
  const { caption, adj } = doc;
  const typeface = typefaces[caption.fontId as keyof typeof typefaces] ?? null;

  const preset: SizePreset =
    doc.presetId === 'custom'
      ? { id: 'custom', name: 'Custom size', short: 'Custom', width: doc.customW, height: doc.customH }
      : (SIZE_PRESETS.find((p) => p.id === doc.presetId) ?? SIZE_PRESETS[0]);

  const matrix = useMemo(() => buildMatrix(doc.look, adj), [doc.look, adj]);
  const state: EditState = {
    fit: doc.fit,
    zoom: doc.zoom,
    background: doc.background,
    color: doc.color,
    padding: doc.padding,
    radius: doc.radius,
    shadow: doc.shadow,
    matrix,
    caption,
    rotation: doc.rotation,
    flipH: doc.flipH,
    flipV: doc.flipV,
    crop: CROPS.find((c) => c.id === doc.crop)?.ratio ?? null,
    cropX: doc.cropX,
    cropY: doc.cropY,
    slides: doc.slides,
  };
  const slides = doc.slides;
  const fullW = preset.width * slides;
  const label = slides > 1 ? `${preset.short} · ${slides} slides` : preset.short;
  const updateCaption = (patch: Partial<Caption>, key = 'caption') => edit({ caption: { ...caption, ...patch } }, key);
  const setAdj = (patch: Partial<Adjustments>, key: string) => edit({ adj: { ...adj, ...patch } }, key);

  /** Turns the photo as it looks now. With one flip on, the stored rotation runs the other way. */
  const rotateBy = (delta: 90 | -90) => {
    const turn = doc.flipH !== doc.flipV ? -delta : delta;
    edit({ rotation: ((((doc.rotation + turn) % 360) + 360) % 360) as Rotation }, `rotate-${Date.now()}`);
  };

  // Ctrl/Cmd+Z to undo and Ctrl/Cmd+Shift+Z or Ctrl+Y to redo on the web (not while typing).
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        redo();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  /** Render the edit again at the preset's exact pixel size, then save and share it. */
  const exportPhoto = async () => {
    if (!image || exporting) return;
    setExporting(true);
    setStatus(null);
    try {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
      if (slides > 1) {
        // Render one slide at a time at its own size, so memory stays at one slide's worth.
        const items: { base64: string; fileName: string }[] = [];
        for (let i = 0; i < slides; i++) {
          const slide = await drawAsImage(
            <SlideScene index={i} image={image} width={fullW} height={preset.height} state={state} typeface={typeface} />,
            { width: preset.width, height: preset.height },
          );
          if (!slide) throw new Error('Rendering failed');
          items.push({
            base64: slide.encodeToBase64(ImageFormat.JPEG, 92),
            fileName: `EZMorph-${preset.id}-${stamp}-${String(i + 1).padStart(2, '0')}of${slides}.jpg`,
          });
        }
        const result = await saveAndShareMany(items);
        setStatus(result.message);
        return;
      }
      const full = await drawAsImage(
        <EditorScene image={image} width={preset.width} height={preset.height} state={state} typeface={typeface} />,
        { width: preset.width, height: preset.height },
      );
      if (!full) throw new Error('Rendering failed');
      const base64 = full.encodeToBase64(ImageFormat.JPEG, 92);
      const result = await saveAndShare(base64, `EZMorph-${preset.id}-${stamp}.jpg`);
      setStatus(result.message);
    } catch {
      setStatus('Export didn’t work. Try again, or choose a smaller photo.');
    } finally {
      setExporting(false);
    }
  };

  // Fit the chosen output shape (all slides of a carousel) inside the space available for the preview.
  const ratio = fullW / preset.height;
  const pw = box.w && box.h ? Math.min(box.w, box.h * ratio) : 0;
  const ph = pw / ratio;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: Math.floor(width - 32), h: Math.floor(height - 32) });
  };

  // ---- Saved projects: every chosen photo becomes a project that saves itself. ----

  /** The save waiting for its delay, if any. Run it early before switching projects or leaving. */
  const pendingSave = useRef<(() => void) | null>(null);
  /** The settings last written, so opening a project doesn't count as a change. */
  const lastSaved = useRef<string | null>(null);
  const flushSave = useCallback(() => pendingSave.current?.(), []);

  useEffect(() => {
    if (!owner || !projectId || !image || !imageReady) return;
    const json = JSON.stringify(doc);
    if (json === lastSaved.current) return;
    const run = () => {
      pendingSave.current = null;
      lastSaved.current = json;
      makeThumb(image, fullW, preset.height, state, typeface)
        .catch(() => null)
        .then((thumb) => saveProject(owner, projectId, { doc, label, ...(thumb ? { thumb } : {}) }))
        .catch(() => setStatus('Couldn’t save your changes on this device. Export to keep a copy.'));
    };
    pendingSave.current = run;
    const timer = setTimeout(run, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
    // `state`, `label` and `fullW` follow from `doc`; listing them would only re-run the same save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, projectId, doc, image, imageReady, typeface]);

  // Finish a waiting save when leaving the editor.
  useEffect(() => () => pendingSave.current?.(), []);

  // Open the project named in the address (from the Projects screen, or a web refresh).
  useEffect(() => {
    const id = params.project;
    if (!owner || !id || id === projectId) return;
    let cancelled = false;
    flushSave();
    loadProject(owner, id)
      .then((p) => {
        if (cancelled) return;
        if (!p) {
          setStatus('That project couldn’t be found. It may have been deleted.');
          return;
        }
        const restored = restoreDoc(p.doc);
        lastSaved.current = p.meta.thumb ? JSON.stringify(restored) : null;
        setProjectId(p.meta.id);
        setStaleImage(image);
        setSource(p.imageUri);
        reset(restored);
        setStatus(null);
      })
      .catch(() => {
        if (!cancelled) setStatus('That project couldn’t be opened on this device.');
      });
    return () => {
      cancelled = true;
    };
    // Only a change of address or user opens a project.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, params.project]);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const uri = !result.canceled ? result.assets?.[0]?.uri : undefined;
    if (!uri) return;
    flushSave();
    setStatus(null);
    setStaleImage(image);
    if (!owner) {
      setProjectId(null);
      setSource(uri);
      return;
    }
    try {
      // Keep the current style: a new photo starts with the settings already chosen.
      const p = await createProject(owner, uri, { doc, label });
      lastSaved.current = null;
      setProjectId(p.meta.id);
      setSource(p.imageUri);
      router.setParams({ project: p.meta.id });
    } catch {
      setProjectId(null);
      setSource(uri);
      setStatus('This photo couldn’t be saved as a project, but you can still edit and export it.');
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.top}>
        <Wordmark size={20} />
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            accessibilityState={{ disabled: !history.canUndo }}
            disabled={!history.canUndo}
            onPress={undo}
            style={[styles.iconBtn, !history.canUndo && styles.iconBtnOff]}>
            <Text style={styles.iconGlyph}>↶</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Redo"
            accessibilityState={{ disabled: !history.canRedo }}
            disabled={!history.canRedo}
            onPress={redo}
            style={[styles.iconBtn, !history.canRedo && styles.iconBtnOff]}>
            <Text style={styles.iconGlyph}>↷</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              flushSave();
              router.push('/projects');
            }}
            style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>Projects</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>Settings</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.meta}>
        <Text style={styles.metaName}>{preset.name}</Text>
        <Text style={styles.metaDims}>
          {slides > 1 ? `${slides} slides · ` : ''}
          {preset.width} × {preset.height}
          {slides > 1 ? ' each' : ''}
        </Text>
        {projectId ? <Text style={styles.metaDims}>· Saved on this device</Text> : null}
      </View>

      <View style={styles.stage} onLayout={onLayout}>
        <View style={[styles.frame, { width: pw, height: ph }]}>
          <EditorCanvas image={image} width={pw} height={ph} state={state} typeface={typeface} />
          {Array.from({ length: slides - 1 }, (_, i) => (
            <View key={i} pointerEvents="none" style={[styles.slideLine, { left: ((i + 1) * pw) / slides }]} />
          ))}
        </View>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.id }}
            onPress={() => setTab(t.id)}
            style={[styles.tab, tab === t.id && styles.tabOn]}>
            <Text style={[styles.tabText, tab === t.id && { color: Colors.cream }]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelInner}>
        {tab === 'size' && (
          <>
            <Label>Fit to</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {SIZE_PRESETS.map((p) => (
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
            </ScrollView>
            <Label style={styles.gapTop}>Carousel</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              <Chip label="Off" selected={slides === 1} onPress={() => edit({ slides: 1 }, 'slides')} />
              {SLIDE_COUNTS.map((n) => (
                <Chip key={n} label={`${n} slides`} selected={slides === n} onPress={() => edit({ slides: n }, 'slides')} />
              ))}
            </ScrollView>
            {slides > 1 && (
              <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
                Your photo flows across {slides} slides with no gaps, so swiping feels like one picture. The caption
                goes on the first slide.
              </Text>
            )}
            {preset.id === 'custom' && (
              <View style={[styles.row, styles.gapTop, { alignItems: 'flex-end' }]}>
                <SizeInput
                  label="Width"
                  value={doc.customW}
                  onCommit={(customW) => edit({ customW }, `custom-w-${Date.now()}`)}
                />
                <Text style={styles.times}>×</Text>
                <SizeInput
                  label="Height"
                  value={doc.customH}
                  onCommit={(customH) => edit({ customH }, `custom-h-${Date.now()}`)}
                />
                <Text style={styles.hint}>
                  px, {CUSTOM_MIN}–{CUSTOM_MAX}
                </Text>
              </View>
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
          </>
        )}

        {tab === 'crop' && (
          <>
            <Label>Rotate and flip</Label>
            <View style={styles.row}>
              <Chip label="↺ Left" selected={false} onPress={() => rotateBy(-90)} />
              <Chip label="↻ Right" selected={false} onPress={() => rotateBy(90)} />
              <Chip
                label="⇋ Flip"
                selected={doc.flipH}
                onPress={() => edit({ flipH: !doc.flipH }, `flip-${Date.now()}`)}
              />
              <Chip
                label="⇵ Flip"
                selected={doc.flipV}
                onPress={() => edit({ flipV: !doc.flipV }, `flip-${Date.now()}`)}
              />
            </View>
            <Label style={styles.gapTop}>Crop photo</Label>
            <View style={styles.row}>
              {CROPS.map((c) => (
                <Chip
                  key={c.id}
                  label={c.label}
                  selected={doc.crop === c.id}
                  onPress={() => edit({ crop: c.id, cropX: 0, cropY: 0 }, 'crop')}
                />
              ))}
            </View>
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
            <View style={[styles.row, styles.gapTop]}>
              <Chip
                label="Reset crop and rotation"
                selected={false}
                onPress={() =>
                  edit(
                    { rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0 },
                    `reset-crop-${Date.now()}`,
                  )
                }
              />
            </View>
          </>
        )}

        {tab === 'border' && (
          <>
            <Label>Background</Label>
            <View style={styles.row}>
              <Chip label="Blur" selected={doc.background === 'blur'} onPress={() => edit({ background: 'blur' }, 'bg')} />
              <Chip label="Color" selected={doc.background === 'color'} onPress={() => edit({ background: 'color' }, 'bg')} />
              <Chip
                label="Gradient"
                selected={doc.background === 'gradient'}
                onPress={() => edit({ background: 'gradient' }, 'bg')}
              />
            </View>
            <Label style={styles.gapTop}>Color</Label>
            <View style={styles.row}>
              {BORDER_COLORS.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Border color ${c}`}
                  accessibilityState={{ selected: doc.color === c && doc.background === 'color' }}
                  onPress={() => edit({ color: c, background: 'color' }, 'bg')}
                  style={[
                    styles.swatch,
                    { backgroundColor: c },
                    doc.color === c && doc.background === 'color' && styles.swatchOn,
                  ]}
                />
              ))}
            </View>
            <SliderRow
              label="Border width"
              value={doc.padding}
              min={0}
              max={25}
              unit="%"
              onChange={(padding) => edit({ padding }, 'padding')}
            />
            <SliderRow label="Rounded corners" value={doc.radius} min={0} max={80} onChange={(radius) => edit({ radius }, 'radius')} />
            <View style={styles.row}>
              <Chip label="Shadow on" selected={doc.shadow} onPress={() => edit({ shadow: true }, 'shadow')} />
              <Chip label="Shadow off" selected={!doc.shadow} onPress={() => edit({ shadow: false }, 'shadow')} />
            </View>
          </>
        )}

        {tab === 'filter' && (
          <>
            <Label>Looks</Label>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {LOOKS.map((l) => (
                <Chip key={l.id} label={l.name} selected={doc.look === l.id} onPress={() => edit({ look: l.id }, 'look')} />
              ))}
            </ScrollView>
            <SliderRow label="Brightness" value={adj.brightness} min={-100} max={100} onChange={(v) => setAdj({ brightness: v }, 'adj-brightness')} />
            <SliderRow label="Contrast" value={adj.contrast} min={-100} max={100} onChange={(v) => setAdj({ contrast: v }, 'adj-contrast')} />
            <SliderRow label="Saturation" value={adj.saturation} min={-100} max={100} onChange={(v) => setAdj({ saturation: v }, 'adj-saturation')} />
            <SliderRow label="Warmth" value={adj.warmth} min={-100} max={100} onChange={(v) => setAdj({ warmth: v }, 'adj-warmth')} />
          </>
        )}

        {tab === 'text' && (
          <>
            <Label>Caption</Label>
            <TextInput
              accessibilityLabel="Caption text"
              value={caption.text}
              onChangeText={(text) => updateCaption({ text }, 'caption-text')}
              placeholder="Add text to your photo"
              placeholderTextColor={Colors.muted}
              maxLength={60}
              style={styles.input}
            />
            <Label style={styles.gapTop}>Font</Label>
            <View style={styles.row}>
              {CAPTION_FONTS.map((f) => (
                <Chip key={f.id} label={f.name} selected={caption.fontId === f.id} onPress={() => updateCaption({ fontId: f.id })} />
              ))}
            </View>
            <SliderRow label="Size" value={caption.size} min={3} max={16} unit="%" onChange={(size) => updateCaption({ size }, 'caption-size')} />
            <Label style={styles.gapTop}>Color</Label>
            <View style={styles.row}>
              {CAPTION_COLORS.map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityLabel={`Text color ${c}`}
                  accessibilityState={{ selected: caption.color === c }}
                  onPress={() => updateCaption({ color: c })}
                  style={[styles.swatch, { backgroundColor: c }, caption.color === c && styles.swatchOn]}
                />
              ))}
            </View>
            <Label style={styles.gapTop}>Position</Label>
            <View style={styles.row}>
              {(['top', 'middle', 'bottom'] as const).map((p) => (
                <Chip
                  key={p}
                  label={p[0].toUpperCase() + p.slice(1)}
                  selected={caption.position === p}
                  onPress={() => updateCaption({ position: p })}
                />
              ))}
            </View>
            <Label style={styles.gapTop}>Style</Label>
            <View style={styles.row}>
              <Chip label="Outline" selected={caption.outline} onPress={() => updateCaption({ outline: !caption.outline })} />
              <Chip label="Shadow" selected={caption.shadow} onPress={() => updateCaption({ shadow: !caption.shadow })} />
            </View>
          </>
        )}

        {tab === 'ai' && (
          <>
            <Label>AI tools</Label>
            <Text style={styles.aiText}>
              AI Expand, background swap, object removal and cutouts arrive in the AI step of the build. Each paid plan
              will include 60 AI edits a month (30 on Lifetime).
            </Text>
          </>
        )}
      </ScrollView>

      {status ? (
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {status}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button label="Choose photo" variant="secondary" onPress={pickPhoto} style={{ flex: 1 }} />
        <Button
          label={exporting ? 'Exporting…' : slides > 1 ? `Export ${slides} slides` : 'Export'}
          disabled={!image || exporting}
          onPress={exportPhoto}
          style={{ flex: 1 }}
          accessibilityHint={
            slides > 1
              ? `Saves ${slides} JPGs, each ${preset.width} by ${preset.height}, in posting order`
              : `Saves a ${preset.width} by ${preset.height} JPG and opens sharing`
          }
        />
      </View>
    </SafeAreaView>
  );
}

/** Number field for a custom size. Saves (within limits) when the field loses focus or Enter is pressed. */
function SizeInput({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const commit = (text: string) => {
    const next = clampSize(Number(text.replace(/[^0-9]/g, '')));
    if (next !== value) onCommit(next);
  };
  return (
    <View style={{ gap: Spacing.xs }}>
      <Label style={{ marginBottom: 0 }}>{label}</Label>
      <TextInput
        // Re-mount when the value changes elsewhere (undo, limits), so the field shows it.
        key={value}
        accessibilityLabel={`Custom ${label.toLowerCase()} in pixels`}
        defaultValue={String(value)}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={4}
        returnKeyType="done"
        onEndEditing={(e) => commit(e.nativeEvent.text)}
        onSubmitEditing={(e) => commit(e.nativeEvent.text)}
        onBlur={(e) => commit((e.nativeEvent as unknown as { text?: string }).text ?? String(value))}
        style={[styles.input, styles.sizeInput]}
      />
    </View>
  );
}

function SliderRow({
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  iconBtn: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.sm },
  iconBtnOff: { opacity: 0.35 },
  iconBtnText: { color: Colors.muted, fontWeight: '700' },
  iconGlyph: { color: Colors.cream, fontSize: 22, fontWeight: '700' },
  times: { color: Colors.muted, fontSize: 18, paddingBottom: 12 },
  hint: { color: Colors.muted, fontSize: 12, paddingBottom: 14 },
  sizeInput: { width: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  meta: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm, paddingBottom: Spacing.xs },
  metaName: { color: Colors.cream, fontWeight: '700', fontSize: 13 },
  metaDims: { color: Colors.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 240 },
  frame: { borderRadius: 4, overflow: 'hidden', backgroundColor: Colors.panel },
  slideLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 0,
    borderLeftWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.cream,
    opacity: 0.8,
  },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: Colors.line },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderColor: 'transparent' },
  tabOn: { borderColor: Colors.ember },
  tabText: { color: Colors.muted, fontWeight: '700', fontSize: 14 },
  panel: { maxHeight: 250, backgroundColor: Colors.panel },
  panelInner: { padding: Spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gapTop: { marginTop: Spacing.lg },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: Colors.line },
  swatchOn: { borderColor: Colors.emberHot, transform: [{ scale: 1.08 }] },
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
  status: {
    color: Colors.cream,
    textAlign: 'center',
    fontSize: 13,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderColor: Colors.line,
    backgroundColor: Colors.ink,
  },
});

