import {
  Image as SkiaImage,
  ImageFormat,
  drawAsImage,
  useFonts,
  useImage,
  type SkImage,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Chip, Wordmark } from '@/components/ui';
import { ALL_SIZES, SIZE_PRESETS, type SizeGroup, type SizePreset } from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { EditorCanvas, placeLayers, type EditState, type Rotation } from '@/features/editor/EditorCanvas';
import { START_DOC, editStateFromDoc, restoreDoc, type Doc } from '@/features/editor/doc';
import { EditorProvider, type EditorApi } from '@/features/editor/EditorContext';
import { FONT_SOURCES } from '@/features/editor/fonts';
import { clamp01, hitTest, type Layer, type TextLayer } from '@/features/editor/layers';
import { buildMatrix, type Adjustments } from '@/features/editor/looks';
import { canCopyImage, copyImage, saveAndShare, saveAndShareMany } from '@/features/editor/saveImage';
import { DEFAULT_QUALITY, EXPORT_FORMATS, type ExportFormat } from '@/features/editor/exportFormat';
import { MAX_CUSTOM_KB, MIN_CUSTOM_KB, describeExport, formatBytes } from '@/features/sizes/targetSize';
import { croppedSize, fitLayout, panFromDrag, pinchZoom } from '@/features/editor/fit';
import { useHistory } from '@/features/editor/useHistory';
import { AiPanel } from '@/features/editor/panels/AiPanel';
import { BorderPanel } from '@/features/editor/panels/BorderPanel';
import { CropPanel } from '@/features/editor/panels/CropPanel';
import { FilterPanel } from '@/features/editor/panels/FilterPanel';
import { SizePanel } from '@/features/editor/panels/SizePanel';
import { StickersPanel } from '@/features/editor/panels/StickersPanel';
import { TextPanel } from '@/features/editor/panels/TextPanel';
import { encodeImage } from '@/features/export/encodeImage';
import { renderEdit, renderSlide, skiaEncoder } from '@/features/export/render';
import { closestAspect, getAiUsage, runAiEdit, upscalePhoto, type AiOp, type AiUsage } from '@/features/ai';
import { factorsFor, type UpscaleFactor } from '@/features/ai/upscale';
import { aiResultUri } from '@/features/ai/resultUri';
import { usePhotoPicker } from '@/features/import/usePhotoPicker';
import { createProject, deleteProject, loadProject, saveProject } from '@/features/projects/store';
import { AccountError } from '@/lib/account';
import { useSession } from '@/lib/session';

const SAMPLE = require('@/assets/images/sample.jpg');

type Tab = 'size' | 'crop' | 'border' | 'filter' | 'text' | 'stickers' | 'ai';
const TABS: { id: Tab; label: string }[] = [
  { id: 'size', label: 'Size' },
  { id: 'crop', label: 'Crop' },
  { id: 'border', label: 'Border' },
  { id: 'filter', label: 'Filter' },
  { id: 'text', label: 'Text' },
  { id: 'stickers', label: 'Stickers' },
  { id: 'ai', label: 'AI' },
];

/** Longest side of the photo sent to the AI. Keeps uploads small and fast. */
const AI_SEND_PX = 2048;

/** Autosave waits this long after the last change. */
const SAVE_DELAY_MS = 600;
/** Longest side of a project's preview thumbnail, in pixels. */
const THUMB_PX = 360;

/** Remembers the export so the Projects screen can list it under Recent exports. */
function markExported(owner: string | null, projectId: string | null, doc: Doc) {
  if (owner && projectId) saveProject(owner, projectId, { doc, exportedAt: Date.now() }).catch(() => {});
}

/** A small JPG of the whole edit (all slides), as a data URI, for the Projects list. */
async function makeThumb(
  image: SkImage,
  width: number,
  height: number,
  state: EditState,
  fonts: SkTypefaceFontProvider | null,
): Promise<string> {
  const s = THUMB_PX / Math.max(width, height);
  const w = Math.max(1, Math.round(width * s));
  const h = Math.max(1, Math.round(height * s));
  const img = await renderEdit({ image, width: w, height: h, state, fonts });
  return `data:image/jpeg;base64,${img.encodeToBase64(ImageFormat.JPEG, 70)}`;
}

export default function Editor() {
  const router = useRouter();
  const params = useLocalSearchParams<{ project?: string }>();
  const { user } = useSession();
  const owner = user?.id ?? null;
  const [source, setSource] = useState<string | number>(SAMPLE);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  // The photo and project that last opened fine, to go back to when a new photo can't be decoded.
  const lastGood = useRef<{ source: string | number; projectId: string | null }>({ source: SAMPLE, projectId: null });
  const projectIdRef = useRef<string | null>(null);
  useEffect(() => {
    projectIdRef.current = projectId;
  }, [projectId]);
  const image = useImage(source, () => {
    const back = lastGood.current;
    const failed = projectIdRef.current;
    if (owner && failed && failed !== back.projectId) deleteProject(owner, failed).catch(() => {});
    setProjectId(back.projectId);
    setSource(back.source);
    router.setParams({ project: back.projectId ?? undefined });
    setStatus('This photo couldn’t be opened. It may be too large or damaged. Your last photo is back on screen.');
  });
  // The image that was showing when a new photo was chosen. Until a different one
  // has loaded, autosave waits, so a new project never gets the old photo's thumbnail.
  const [staleImage, setStaleImage] = useState<SkImage | null>(null);
  const imageReady = image !== null && image !== staleImage;
  useEffect(() => {
    if (imageReady) lastGood.current = { source, projectId };
  }, [imageReady, source, projectId]);

  const history = useHistory<Doc>(START_DOC);
  const doc = history.value;
  const edit = history.update;
  const { undo, redo, reset } = history;
  const [confirmReset, setConfirmReset] = useState(false);
  const isOriginal = JSON.stringify(doc) === JSON.stringify(START_DOC);
  /** Puts every edit back to the starting values (the photo stays). One undoable step. */
  const resetEdits = () => {
    setConfirmReset(false);
    edit(START_DOC, 'reset');
  };
  const [tab, setTab] = useState<Tab>('size');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [exporting, setExporting] = useState(false);
  /** Which tab of the size picker is open, and an optional file-size limit for the export. */
  const [sizeGroup, setSizeGroup] = useState<SizeGroup>('Popular');
  const [maxKB, setMaxKB] = useState<number | null>(null);
  /** Export format, the JPG/WebP quality ceiling (percent), and a typed file-size limit in KB. */
  const [format, setFormat] = useState<ExportFormat>('jpg');
  const [quality, setQuality] = useState(DEFAULT_QUALITY);
  const [customOn, setCustomOn] = useState(false);
  const [customText, setCustomText] = useState('');
  const [aiOp, setAiOp] = useState<AiOp>('expand');
  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [upscaleFactor, setUpscaleFactor] = useState<UpscaleFactor>('x2');
  const [aiUsage, setAiUsage] = useState<AiUsage | null>(null);

  const fonts = useFonts(FONT_SOURCES);
  const { adj, layers } = doc;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = layers.find((l) => l.id === selectedId) ?? null;

  const preset: SizePreset =
    doc.presetId === 'custom'
      ? { id: 'custom', name: 'Custom size', short: 'Custom', width: doc.customW, height: doc.customH, group: 'Popular' }
      : (ALL_SIZES.find((p) => p.id === doc.presetId) ?? SIZE_PRESETS[0]);

  const matrix = useMemo(() => buildMatrix(doc.look, adj), [doc.look, adj]);
  const state = editStateFromDoc(doc, matrix);
  const slides = doc.slides;
  const fullW = preset.width * slides;
  const label = slides > 1 ? `${preset.short} · ${slides} slides` : preset.short;

  // ---- Text and stickers ----
  const updateLayer = (id: string, patch: Partial<TextLayer>, key: string) =>
    edit({ layers: layers.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }, `${key}-${id}`);
  const addLayer = (layer: Layer) => {
    edit({ layers: [...layers, layer] }, `add-${layer.id}`);
    setSelectedId(layer.id);
  };
  const deleteLayer = (id: string) => {
    edit({ layers: layers.filter((l) => l.id !== id) }, `delete-${id}`);
    setSelectedId(null);
  };
  /** Middle of whichever slide the layer is on. */
  const centerLayer = (l: Layer) =>
    updateLayer(l.id, { x: (Math.min(slides - 1, Math.floor(l.x * slides)) + 0.5) / slides, y: 0.5 }, 'center');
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
    if (customOn && maxKB === null) {
      setStatus(`Enter a file-size limit in KB, from ${MIN_CUSTOM_KB} to ${MAX_CUSTOM_KB.toLocaleString('en-US')}, or pick another limit.`);
      return;
    }
    setExporting(true);
    setStatus(null);
    try {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
      let missed: string | null = null;
      const fmt = EXPORT_FORMATS[format];
      const settings = { format, quality, maxKB };
      if (slides > 1) {
        // Render one slide at a time at its own size, so memory stays at one slide's worth.
        const items: { base64: string; fileName: string }[] = [];
        let total = 0;
        for (let i = 0; i < slides; i++) {
          const slide = await renderSlide({
            image,
            width: preset.width,
            height: preset.height,
            state,
            fonts,
            index: i,
            fullWidth: fullW,
          });
          const { base64, info } = encodeImage(skiaEncoder(slide), settings);
          if (info.missed) missed = info.missed;
          total += info.bytes;
          items.push({
            base64,
            fileName: `EZMorph-${preset.id}-${stamp}-${String(i + 1).padStart(2, '0')}of${slides}.${fmt.ext}`,
          });
        }
        const result = await saveAndShareMany(items, format);
        markExported(owner, projectId, doc);
        const note = `${fmt.label}, ${formatBytes(total)} in all.`;
        setStatus(missed ? `${missed} ${result.message} ${note}` : `${result.message} ${note}`);
        return;
      }
      const full = await renderEdit({ image, width: preset.width, height: preset.height, state, fonts });
      const { base64, info } = encodeImage(skiaEncoder(full), settings);
      if (info.missed) missed = info.missed;
      const result = await saveAndShare(base64, `EZMorph-${preset.id}-${stamp}.${fmt.ext}`, format);
      markExported(owner, projectId, doc);
      const note = `${fmt.label}, ${describeExport(info)}`;
      setStatus(missed ? `${missed} ${result.message} ${note}` : `${result.message} ${note}`);
    } catch {
      setStatus('Export didn’t work. Try again, or choose a smaller photo.');
    } finally {
      setExporting(false);
    }
  };

  /** Web: put the edit on the clipboard as a PNG at the preset's exact size. */
  const copyPhoto = () => {
    if (!image || exporting) return;
    setExporting(true);
    setStatus(null);
    // Start the copy inside the click and hand it the render as a promise, or the browser refuses it.
    const png = renderEdit({ image, width: preset.width, height: preset.height, state, fonts }).then((full) =>
      full.encodeToBase64(ImageFormat.PNG, 100),
    );
    copyImage(png)
      .then((r) => setStatus(r.message))
      .finally(() => setExporting(false));
  };

  // Fit the chosen output shape (all slides of a carousel) inside the space available for the preview.
  const ratio = fullW / preset.height;
  const pw = box.w && box.h ? Math.min(box.w, box.h * ratio) : 0;
  const ph = pw / ratio;

  // Layer boxes at preview size, for selecting and dragging on the preview.
  const boxes = placeLayers(layers, fonts, pw, ph, pw / slides).map((p) => p.box);
  const selectedBox = selected ? (boxes[layers.indexOf(selected)] ?? null) : null;
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  // Moving the photo: one finger pans, two fingers pinch-zoom, and the wheel zooms on the web.
  const cropped = image ? croppedSize(image.width(), image.height(), doc.rotation, state.crop) : null;
  const photoFit = cropped
    ? fitLayout({
        ow: cropped.w,
        oh: cropped.h,
        width: pw,
        height: ph,
        pad: Math.round((Math.min(pw / slides, ph) * doc.padding) / 100),
        fit: doc.fit,
        zoom: doc.zoom,
        panX: doc.panX,
        panY: doc.panY,
      })
    : null;
  const photoDrag = useRef<{ x: number; y: number; panX: number; panY: number; dist: number; zoom: number } | null>(null);
  const overlayRef = useRef<ComponentRef<typeof View>>(null);
  const zoomNow = useRef(doc.zoom);
  useEffect(() => {
    zoomNow.current = doc.zoom;
  }, [doc.zoom]);
  useEffect(() => {
    const el = overlayRef.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !el?.addEventListener) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      edit({ zoom: pinchZoom(zoomNow.current, 1, Math.exp(-e.deltaY / 400)) }, 'zoom');
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [edit]);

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
      makeThumb(image, fullW, preset.height, state, fonts)
        .catch(() => null)
        .then((thumb) => saveProject(owner, projectId, { doc, label, ...(thumb ? { thumb } : {}) }))
        .catch(() => setStatus('Couldn’t save your changes on this device. Export to keep a copy.'));
    };
    pendingSave.current = run;
    const timer = setTimeout(run, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
    // `state`, `label` and `fullW` follow from `doc`; listing them would only re-run the same save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, projectId, doc, image, imageReady, fonts]);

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

  /** Starts a new project from a photo, keeping the style chosen so far. */
  const openPhoto = async (uri: string) => {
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

  /** Opens a photo that arrived by drop, paste, share or file dialog, then shows its size warning if it has one. */
  const openImported = async (uri: string, warning: string | null) => {
    await openPhoto(uri);
    if (warning) setStatus(warning);
  };
  const picker = usePhotoPicker(openImported, setStatus);

  // ---- AI tools ----

  useEffect(() => {
    if (tab !== 'ai') return;
    getAiUsage()
      .then(setAiUsage)
      .catch(() => setAiUsage(null));
  }, [tab]);

  /** Photo size, and the enlargement factors that stay within the upscaler's 17 megapixel limit. */
  const photoW = image?.width() ?? 0;
  const photoH = image?.height() ?? 0;
  const upscaleFactors = factorsFor(photoW, photoH);
  const chosenFactor = upscaleFactors.includes(upscaleFactor) ? upscaleFactor : upscaleFactors[0];

  /** Enlarges the photo with the Vertex AI upscaler. The result opens as a new project, like the other AI tools. */
  const runUpscale = async () => {
    if (!image || aiBusy || !chosenFactor) return;
    setAiBusy(true);
    setStatus(null);
    try {
      const result = await upscalePhoto({
        image: image.encodeToBase64(ImageFormat.JPEG, 95),
        width: photoW,
        height: photoH,
        factor: chosenFactor,
      });
      setAiUsage({ used: result.used, limit: result.limit });
      await openPhoto(await aiResultUri(result.image, result.mimeType));
      edit({ rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0, panX: 0, panY: 0 }, 'ai-reset');
      setStatus('Done. Your original photo is still in Projects.');
    } catch (err) {
      setStatus(err instanceof AccountError ? err.message : 'Enlarging didn’t work. Try again.');
    } finally {
      setAiBusy(false);
    }
  };

  /** Sends the photo to the AI. The result opens as a new project, so the original stays in Projects. */
  const runAi = async () => {
    if (aiOp === 'upscale') return runUpscale();
    if (!image || aiBusy) return;
    const text = aiText.trim();
    if (aiOp !== 'expand' && !text) {
      setStatus('Describe what you want first.');
      return;
    }
    setAiBusy(true);
    setStatus(null);
    try {
      const k = Math.min(1, AI_SEND_PX / Math.max(image.width(), image.height()));
      const w = Math.max(1, Math.round(image.width() * k));
      const h = Math.max(1, Math.round(image.height() * k));
      const small = await drawAsImage(<SkiaImage image={image} x={0} y={0} width={w} height={h} fit="fill" />, {
        width: w,
        height: h,
      });
      if (!small) throw new Error('Rendering failed');
      const aspect = aiOp === 'expand' ? closestAspect(fullW, preset.height) : closestAspect(image.width(), image.height());
      const result = await runAiEdit({ op: aiOp, image: small.encodeToBase64(ImageFormat.JPEG, 90), aspect, prompt: text });
      setAiUsage({ used: result.used, limit: result.limit });
      await openPhoto(await aiResultUri(result.image, result.mimeType));
      // The AI worked from the unrotated, uncropped photo, so the new one starts that way too.
      edit({ rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0, panX: 0, panY: 0 }, 'ai-reset');
      setStatus('Done. Your original photo is still in Projects.');
    } catch (err) {
      setStatus(err instanceof AccountError ? err.message : 'The AI edit didn’t work. Try again.');
    } finally {
      setAiBusy(false);
    }
  };

  const api: EditorApi = {
    doc,
    edit,
    image,
    preset,
    label,
    state,
    fonts,
    photoW,
    photoH,
    setStatus,
    rotateBy,
    setAdj,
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
    selectedId,
    setSelectedId,
    selected,
    updateLayer,
    addLayer,
    deleteLayer,
    centerLayer,
    aiOp,
    setAiOp,
    aiText,
    setAiText,
    aiBusy,
    aiUsage,
    upscaleFactors,
    chosenFactor,
    setUpscaleFactor,
    runAi,
    runUpscale,
  };

  return (
    <EditorProvider value={api}>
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

        {confirmReset && !isOriginal ? (
          <View style={styles.resetConfirm} accessibilityLiveRegion="polite">
            <Text style={styles.resetText}>Reset every edit on this photo? You can undo it.</Text>
            <Chip label="Reset" selected onPress={resetEdits} />
            <Chip label="Keep" selected={false} onPress={() => setConfirmReset(false)} />
          </View>
        ) : null}

        <View style={styles.meta}>
          <Text style={styles.metaName}>{preset.name}</Text>
          <Text style={styles.metaDims}>
            {slides > 1 ? `${slides} slides · ` : ''}
            {preset.width} × {preset.height}
            {slides > 1 ? ' each' : ''}
          </Text>
          {projectId ? <Text style={styles.metaDims}>· Saved on this device</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset all edits"
            accessibilityState={{ disabled: isOriginal }}
            disabled={isOriginal}
            hitSlop={14}
            onPress={() => setConfirmReset(true)}
            style={isOriginal ? styles.iconBtnOff : undefined}>
            <Text style={styles.resetLink}>Reset</Text>
          </Pressable>
        </View>

        <View style={styles.stage} onLayout={onLayout}>
          <View style={[styles.frame, { width: pw, height: ph }]}>
            <EditorCanvas image={image} width={pw} height={ph} state={state} fonts={fonts} selected={selectedBox} />
            {Array.from({ length: slides - 1 }, (_, i) => (
              <View key={i} pointerEvents="none" style={[styles.slideLine, { left: ((i + 1) * pw) / slides }]} />
            ))}
            {/* Press a text or sticker to select it, then drag to move it. Elsewhere, drag moves the photo and two fingers zoom it. */}
            <View
              ref={overlayRef}
              style={StyleSheet.absoluteFill}
              accessibilityHint="Drag to move the photo. Pinch or scroll to zoom."
              onStartShouldSetResponder={(e) => {
                const { locationX: x, locationY: y } = e.nativeEvent;
                const i = hitTest(boxes, x, y, 8);
                if (i === null) {
                  if (!photoFit) return false;
                  photoDrag.current = { x, y, panX: doc.panX, panY: doc.panY, dist: 0, zoom: doc.zoom };
                  return true;
                }
                const l = layers[i];
                drag.current = { id: l.id, dx: l.x * pw - x, dy: l.y * ph - y };
                setSelectedId(l.id);
                setTab(l.kind === 'text' ? 'text' : 'stickers');
                return true;
              }}
              onResponderTerminationRequest={() => false}
              onResponderMove={(e) => {
                const { locationX: x, locationY: y, touches } = e.nativeEvent;
                const p = photoDrag.current;
                if (p && photoFit) {
                  if (touches.length >= 2) {
                    const dist = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
                    if (!p.dist) Object.assign(p, { dist, zoom: doc.zoom });
                    else edit({ zoom: pinchZoom(p.zoom, p.dist, dist) }, 'pinch');
                  } else if (p.dist) {
                    // One finger lifted after a pinch: carry on panning from where it is now.
                    Object.assign(p, { dist: 0, x, y, panX: doc.panX, panY: doc.panY });
                  } else {
                    edit(
                      {
                        panX: panFromDrag(p.panX, x - p.x, photoFit.overflowX),
                        panY: panFromDrag(p.panY, y - p.y, photoFit.overflowY),
                      },
                      'pan',
                    );
                  }
                  return;
                }
                const d = drag.current;
                if (!d) return;
                updateLayer(d.id, { x: clamp01((x + d.dx) / pw), y: clamp01((y + d.dy) / ph) }, 'drag');
              }}
              onResponderRelease={() => (drag.current = photoDrag.current = null)}
              onResponderTerminate={() => (drag.current = photoDrag.current = null)}
            />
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
          {tab === 'size' && <SizePanel />}
          {tab === 'crop' && <CropPanel />}
          {tab === 'border' && <BorderPanel />}
          {tab === 'filter' && <FilterPanel />}
          {tab === 'text' && <TextPanel />}
          {tab === 'stickers' && <StickersPanel />}
          {tab === 'ai' && <AiPanel />}
        </ScrollView>

        {status ? (
          <Text style={styles.status} accessibilityLiveRegion="polite">
            {status}
          </Text>
        ) : null}
        <View style={styles.actions}>
          <Button label="Choose photo" variant="secondary" onPress={picker.choose} style={{ flex: 1 }} />
          {picker.canCamera ? (
            <Button label="Camera" variant="secondary" onPress={picker.camera} style={{ flex: 1 }} />
          ) : null}
          {slides === 1 && canCopyImage() ? (
            <Button
              label="Copy"
              variant="secondary"
              disabled={!image || exporting}
              onPress={copyPhoto}
              style={{ flex: 1 }}
              accessibilityHint={`Copies a ${preset.width} by ${preset.height} PNG to the clipboard`}
            />
          ) : null}
          <Button
            label={exporting ? 'Exporting…' : slides > 1 ? `Export ${slides} slides` : 'Export'}
            disabled={!image || exporting}
            onPress={exportPhoto}
            style={{ flex: 1 }}
            accessibilityHint={
              slides > 1
                ? `Saves ${slides} ${EXPORT_FORMATS[format].label} files, each ${preset.width} by ${preset.height}, in posting order`
                : `Saves a ${preset.width} by ${preset.height} ${EXPORT_FORMATS[format].label} and opens sharing`
            }
          />
        </View>
        {picker.dragging ? (
          <View pointerEvents="none" style={styles.dropZone}>
            <Text style={styles.dropText}>Drop a photo to edit</Text>
          </View>
        ) : null}
      </SafeAreaView>
    </EditorProvider>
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
  resetConfirm: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  resetText: { color: Colors.cream, fontSize: 13, flexShrink: 1 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  iconBtn: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.sm },
  iconBtnOff: { opacity: 0.35 },
  iconBtnText: { color: Colors.muted, fontWeight: '700' },
  iconGlyph: { color: Colors.cream, fontSize: 22, fontWeight: '700' },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.sm, paddingBottom: Spacing.xs },
  resetLink: { color: Colors.cream, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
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
  tab: {
    flexGrow: 1,
    minHeight: 46,
    paddingHorizontal: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderColor: 'transparent',
  },
  tabOn: { borderColor: Colors.ember },
  tabText: { color: Colors.muted, fontWeight: '700', fontSize: 14 },
  panel: { maxHeight: 250, backgroundColor: Colors.panel },
  panelInner: { padding: Spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  dropZone: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    margin: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.ember,
    backgroundColor: 'rgba(12,19,24,0.9)',
  },
  dropText: { color: Colors.cream, fontSize: 20, fontWeight: '700' },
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

