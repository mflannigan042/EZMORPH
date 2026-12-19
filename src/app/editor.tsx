import {
  Image as SkiaImage,
  ImageFormat,
  drawAsImage,
  useFonts,
  useImage,
  type SkImage,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement } from 'react';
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

import { SliderRow } from '@/components/SliderRow';
import { Button, Chip, ChipRow, Label, Wordmark } from '@/components/ui';
import {
  ALL_SIZES,
  BORDER_COLORS,
  CUSTOM_MAX,
  CUSTOM_MIN,
  KB_LIMITS,
  describeCheck,
  SIZE_PRESETS,
  type SizePreset,
} from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';
import {
  EditorCanvas,
  EditorScene,
  SlideScene,
  placeLayers,
  type Background,
  type EditState,
  type FitMode,
  type Rotation,
} from '@/features/editor/EditorCanvas';
import { FONT_SOURCES, TEXT_COLORS, TEXT_FONTS } from '@/features/editor/fonts';
import {
  EMOJI,
  SHAPES,
  clamp01,
  hitTest,
  layersFromSaved,
  newEmoji,
  newShape,
  newText,
  type Layer,
  type TextLayer,
  type TextShape,
} from '@/features/editor/layers';
import {
  LOOK_CATEGORIES,
  NO_ADJUSTMENTS,
  STYLE_PRESETS,
  buildMatrix,
  categoryOfLook,
  looksIn,
  type Adjustments,
} from '@/features/editor/looks';
import { canCopyImage, copyImage, saveAndShare, saveAndShareMany } from '@/features/editor/saveImage';
import {
  DEFAULT_QUALITY,
  EXPORT_FORMATS,
  FORMAT_ORDER,
  MIN_QUALITY,
  needsWhiteFill,
  type ExportFormat,
} from '@/features/editor/exportFormat';
import { ExportCanceled, ExportError, describeExportError } from '@/features/editor/exportErrors';
import {
  MAX_CUSTOM_KB,
  MIN_CUSTOM_KB,
  base64Bytes,
  describeEstimate,
  describeExport,
  formatBytes,
  formatKB,
  kbToBytes,
  parseCustomKB,
  searchQualityAsync,
} from '@/features/sizes/targetSize';
import { croppedSize, fitLayout, panFromDrag, pinchZoom } from '@/features/editor/fit';
import { SizePicker } from '@/features/sizes/SizePicker';
import { FRAME_STYLES } from '@/features/editor/frames';
import {
  DEFAULT_DPI,
  DPI_OPTIONS,
  SIZE_UNITS,
  formatUnit,
  parseSizeText,
  setSide,
  swapSize,
  toPx,
  type SizeUnit,
} from '@/features/sizes/customSize';
import { useHistory } from '@/features/editor/useHistory';
import { closestAspect, getAiUsage, runAiEdit, upscalePhoto, type AiOp, type AiUsage } from '@/features/ai';
import { MAX_ENLARGEABLE_MP, UPSCALE_FACTORS, factorsFor, scaleOf, type UpscaleFactor } from '@/features/ai/upscale';
import { ReportAiResult } from '@/features/ai/ReportAiResult';
import { takePendingPhoto } from '@/features/import/pending';
import { greenScreenToPng } from '@/features/ai/cutout';
import { aiResultUri } from '@/features/ai/resultUri';
import { useSharedPhoto } from '@/features/import/ShareIntent';
import { checkSize } from '@/features/import/limits';
import { useWebImport } from '@/features/import/webImport';
import { createProject, deleteProject, loadProject, saveProject } from '@/features/projects/store';
import { readDefaultFormat } from '@/features/settings/localData';
import { videoToolAvailable } from '@/features/video/resizeVideo';
import { AccountError } from '@/lib/account';
import { track } from '@/lib/analytics';
import { reportError } from '@/lib/monitoring';
import { isOffline, offlineMessage } from '@/lib/network';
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

const TEXT_SHAPES: { id: TextShape; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'box', label: 'Box' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'pill', label: 'Pill' },
];

const CROPS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'original', label: 'Original', ratio: null },
  { id: 'output', label: 'Match size', ratio: null },
  { id: '1:1', label: 'Square', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '5:4', label: '5:4', ratio: 5 / 4 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '2:3', label: '2:3', ratio: 2 / 3 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '21:9', label: '21:9', ratio: 21 / 9 },
  { id: '2:1', label: '2:1', ratio: 2 },
  { id: '1:2', label: '1:2', ratio: 1 / 2 },
  { id: '1.91:1', label: '1.91:1', ratio: 1.91 },
];

/** Everything the user can change, kept together so undo and redo cover all of it. */
type Doc = {
  presetId: string;
  customW: number;
  customH: number;
  /** How the custom size is typed and shown. The size itself is always kept in pixels. */
  customUnit: SizeUnit;
  customDpi: number;
  /** Width / height while "Lock ratio" is on, otherwise null. */
  customRatio: number | null;
  fit: FitMode;
  zoom: number;
  /** Where the photo sits across its overflow, -1..1, 0 = centred (see features/editor/fit.ts). */
  panX: number;
  panY: number;
  background: Background;
  color: string;
  padding: number;
  radius: number;
  shadow: boolean;
  /** Border style id from features/editor/frames.ts, or 'none', and its colour. */
  frame: string;
  frameColor: string;
  look: string;
  /** How much of the look shows, 0..100. */
  lookStrength: number;
  adj: Adjustments;
  /** Text and stickers over the photo, bottom to top. */
  layers: Layer[];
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
  customUnit: 'px',
  customDpi: DEFAULT_DPI,
  customRatio: null,
  fit: 'contain',
  zoom: 1,
  panX: 0,
  panY: 0,
  background: 'blur',
  color: BORDER_COLORS[0],
  padding: 6,
  radius: 0,
  shadow: true,
  frame: 'none',
  frameColor: BORDER_COLORS[0],
  look: 'original',
  lookStrength: 100,
  adj: NO_ADJUSTMENTS,
  layers: [],
  rotation: 0,
  flipH: false,
  flipV: false,
  crop: 'original',
  cropX: 0,
  cropY: 0,
  slides: 1,
};

const AI_TOOLS: { id: AiOp; label: string; blurb: string; field?: { label: string; placeholder: string } }[] = [
  {
    id: 'expand',
    label: 'AI Expand',
    blurb: 'Fills the whole frame by continuing your photo past its edges, instead of using a border.',
  },
  {
    id: 'background',
    label: 'Swap background',
    blurb: 'Keeps the people and objects and puts them in a new setting.',
    field: { label: 'New background', placeholder: 'A sunny beach at sunset' },
  },
  {
    id: 'cutout',
    label: 'Remove background',
    blurb: 'Cuts out the person or object and leaves the background transparent. Save it as PNG or WebP to keep the transparency, or put it on a new color on the Size tab. Works best when the subject isn’t green.',
  },
  {
    id: 'remove',
    label: 'Remove object',
    blurb: 'Erases something from the photo and fills in the space.',
    field: { label: 'What should be removed?', placeholder: 'The red car on the left' },
  },
  {
    id: 'upscale',
    label: 'Enlarge',
    blurb: 'Makes your photo bigger with more pixels, using Google’s AI upscaler. Best for small or low-resolution photos. It adds size and detail, but it won’t fix every blur.',
  },
];
/** The AI's picture could not be turned into a cut-out. */
class CutoutError extends Error {}
/** Longest side of the photo sent to the AI. Keeps uploads small and fast. */
const AI_SEND_PX = 2048;

const SLIDE_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Autosave waits this long after the last change. */
const SAVE_DELAY_MS = 600;
/** Longest side of a project's preview thumbnail, in pixels. */
const THUMB_PX = 360;

/** The current time, read only inside event handlers (not while rendering). */
const nowMs = () => Date.now();

/** Saved settings over today's defaults, so projects saved by older versions still open. */
function restoreDoc(saved: unknown): Doc {
  if (!saved || typeof saved !== 'object') return START;
  // Projects saved before text layers had a single `caption`; layersFromSaved turns it into a layer.
  const { caption: _old, ...s } = saved as Partial<Doc> & { caption?: unknown };
  return { ...START, ...s, adj: { ...NO_ADJUSTMENTS, ...s.adj }, layers: layersFromSaved(saved as never) };
}

/** A small JPG of the whole edit (all slides), as a data URI, for the Projects list. */
async function makeThumb(
  image: SkImage,
  width: number,
  height: number,
  state: EditState,
  fonts: SkTypefaceFontProvider | null,
): Promise<string | null> {
  const s = THUMB_PX / Math.max(width, height);
  const w = Math.max(1, Math.round(width * s));
  const h = Math.max(1, Math.round(height * s));
  // A thumbnail is a JPG, which has no transparency, so a transparent background is shown on white.
  const flat: EditState = state.background === 'transparent' ? { ...state, background: 'color', color: '#FFFFFF' } : state;
  const img = await drawAsImage(<EditorScene image={image} width={w} height={h} state={flat} fonts={fonts} />, {
    width: w,
    height: h,
  });
  return img ? `data:image/jpeg;base64,${img.encodeToBase64(ImageFormat.JPEG, 70)}` : null;
}

export default function Editor() {
  const router = useRouter();
  const params = useLocalSearchParams<{ project?: string }>();
  const { user, isPaid } = useSession();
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

  const history = useHistory<Doc>(START);
  const doc = history.value;
  const edit = history.update;
  const { undo, redo, reset } = history;
  const [confirmReset, setConfirmReset] = useState(false);
  const isOriginal = JSON.stringify(doc) === JSON.stringify(START);
  /** Puts every edit back to the starting values (the photo stays). One undoable step. */
  const resetEdits = () => {
    setConfirmReset(false);
    edit(START, 'reset');
  };
  const [tab, setTab] = useState<Tab>('size');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [exporting, setExporting] = useState(false);
  /** While exporting: making the file (can be canceled) or saving it (can't). */
  const [exportStep, setExportStep] = useState<'making' | 'saving' | null>(null);
  const cancelExport = useRef(false);
  /** When the current photo opened, to measure the time to a first export. */
  const photoOpenedAt = useRef(nowMs());
  /** Result of Check file size. Only shown while nothing it depends on has changed (see exportKey). */
  const [estimate, setEstimate] = useState<{ key: string; text: string } | null>(null);
  /** An optional file-size limit for the export. */
  const [maxKB, setMaxKB] = useState<number | null>(null);
  /** Export format, the JPG/WebP quality ceiling (percent), and a typed file-size limit in KB. */
  const [format, setFormat] = useState<ExportFormat>(readDefaultFormat);
  const [quality, setQuality] = useState(DEFAULT_QUALITY);
  const [customOn, setCustomOn] = useState(false);
  const [customText, setCustomText] = useState('');
  const [lookCat, setLookCat] = useState<string | null>(null);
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

  const matrix = useMemo(() => buildMatrix(doc.look, adj, doc.lookStrength), [doc.look, adj, doc.lookStrength]);
  const state: EditState = {
    fit: doc.fit,
    zoom: doc.zoom,
    panX: doc.panX,
    panY: doc.panY,
    background: doc.background,
    color: doc.color,
    padding: doc.padding,
    radius: doc.radius,
    shadow: doc.shadow,
    frame: doc.frame,
    frameColor: doc.frameColor,
    matrix,
    vignette: adj.vignette,
    sharpen: adj.sharpen,
    clarity: adj.clarity,
    grain: adj.grain,
    layers,
    rotation: doc.rotation,
    flipH: doc.flipH,
    flipV: doc.flipV,
    crop: doc.crop === 'output' ? (preset.width * doc.slides) / preset.height : (CROPS.find((c) => c.id === doc.crop)?.ratio ?? null),
    cropX: doc.cropX,
    cropY: doc.cropY,
    slides: doc.slides,
  };
  const slides = doc.slides;
  /** Everything an export depends on. A size check is shown only while this is unchanged. */
  const exportKey = JSON.stringify([doc, source, format, quality, maxKB]);
  const freshEstimate = estimate && estimate.key === exportKey ? estimate.text : null;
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

  /** Remembers the export so the Projects screen can list it under Recent exports. */
  const markExported = () => {
    if (owner && projectId) saveProject(owner, projectId, { doc, exportedAt: nowMs() }).catch(() => {});
  };

  /** Lets the screen update, then stops the export if Cancel was pressed. Runs between the steps of an export. */
  const checkpoint = async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (cancelExport.current) throw new ExportCanceled();
  };

  /**
   * Draws the edit at the preset's exact pixel size and makes the file(s), without saving. Export saves the
   * result; Check file size only reports it. Each step can be stopped with Cancel, and a failure says which
   * step it was (drawing, making the file).
   */
  const renderExport = async () => {
    if (!image) throw new ExportError('draw', new Error('No photo'));
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
    const fmt = EXPORT_FORMATS[format];
    const skiaFormat = ImageFormat[fmt.skia];
    // JPG can't be transparent: a transparent background becomes white (PNG and WebP keep it).
    const drawState: EditState = needsWhiteFill(state.background, format)
      ? { ...state, background: 'color', color: '#FFFFFF' }
      : state;
    let missed = false;
    const info = { bytes: 0, quality: null as number | null, fullBytes: null as number | null };

    /** The chosen format at the chosen quality, or the highest quality that fits the limit. PNG is lossless. */
    const encode = async (img: { encodeToBase64: (f: ImageFormat, q: number) => string }) => {
      try {
        await checkpoint();
        if (!fmt.lossy) {
          const b64 = img.encodeToBase64(skiaFormat, 100);
          if (!b64) throw new Error('The encoder returned nothing');
          info.bytes = base64Bytes(b64);
          return b64;
        }
        const cache = new Map<number, string>();
        const at = (q: number) => {
          let b64 = cache.get(q);
          if (b64 === undefined) {
            b64 = img.encodeToBase64(skiaFormat, q);
            if (!b64) throw new Error('The encoder returned nothing');
            cache.set(q, b64);
          }
          return b64;
        };
        let chosen = quality;
        if (maxKB) {
          const r = await searchQualityAsync(
            (q) => base64Bytes(at(q)),
            kbToBytes(maxKB),
            { start: quality, floor: Math.min(MIN_QUALITY, quality) },
            checkpoint,
          );
          chosen = r.quality;
          if (!r.ok) missed = true;
        }
        const b64 = at(chosen);
        info.bytes = base64Bytes(b64);
        info.quality = chosen;
        if (chosen < 100) {
          await checkpoint();
          info.fullBytes = base64Bytes(at(100));
        }
        return b64;
      } catch (err) {
        throw err instanceof ExportCanceled ? err : new ExportError('encode', err);
      }
    };
    const draw = async (scene: ReactElement) => {
      await checkpoint();
      try {
        const out = await drawAsImage(scene, { width: preset.width, height: preset.height });
        if (!out) throw new Error('Rendering failed');
        return out;
      } catch (err) {
        throw err instanceof ExportCanceled ? err : new ExportError('draw', err);
      }
    };

    const items: { base64: string; fileName: string }[] = [];
    let total = 0;
    if (slides > 1) {
      // Render one slide at a time at its own size, so memory stays at one slide's worth.
      for (let i = 0; i < slides; i++) {
        const slide = await draw(
          <SlideScene index={i} image={image} width={fullW} height={preset.height} state={drawState} fonts={fonts} />,
        );
        const b64 = await encode(slide);
        total += info.bytes;
        items.push({
          base64: b64,
          fileName: `EZMorph-${preset.id}-${stamp}-${String(i + 1).padStart(2, '0')}of${slides}.${fmt.ext}`,
        });
      }
    } else {
      const full = await draw(
        <EditorScene image={image} width={preset.width} height={preset.height} state={drawState} fonts={fonts} />,
      );
      const b64 = await encode(full);
      total = info.bytes;
      items.push({ base64: b64, fileName: `EZMorph-${preset.id}-${stamp}.${fmt.ext}` });
    }
    await checkpoint();
    return { items, info, total, missed, whiteFilled: drawState !== state };
  };

  /** Export: make the file(s) and save or share them. Check file size: make them and only report the size. */
  const runExport = async (mode: 'save' | 'check') => {
    if (!image || exporting) return;
    if (customOn && maxKB === null) {
      setStatus(`Enter a file-size limit in KB, from ${MIN_CUSTOM_KB} to ${MAX_CUSTOM_KB.toLocaleString('en-US')}, or pick another limit.`);
      return;
    }
    cancelExport.current = false;
    setExporting(true);
    setExportStep('making');
    setStatus(null);
    const fmt = EXPORT_FORMATS[format];
    try {
      const r = await renderExport();
      const missedText = r.missed && maxKB
        ? `Could not get under ${formatKB(maxKB)} at this size. The smallest was ${formatBytes(r.info.bytes)}. Choose a smaller size to go lower.`
        : null;
      const filled = r.whiteFilled ? ' The transparent background is filled with white because JPG can’t be transparent. Use PNG or WebP to keep it.' : '';
      if (mode === 'check') {
        setEstimate({
          key: exportKey,
          text:
            describeEstimate({
              width: preset.width,
              height: preset.height,
              slides,
              format: fmt.label,
              bytes: r.info.bytes,
              quality: r.info.quality,
              fullBytes: r.info.fullBytes,
              total: r.total,
              limitKB: maxKB,
              missed: r.missed,
            }) + filled,
        });
        return;
      }
      setExportStep('saving');
      let result;
      try {
        result = slides > 1 ? await saveAndShareMany(r.items, format) : await saveAndShare(r.items[0].base64, r.items[0].fileName, format);
      } catch (err) {
        throw new ExportError('save', err);
      }
      markExported();
      track('export_done', {
        format,
        preset: preset.id,
        seconds_since_photo: (nowMs() - photoOpenedAt.current) / 1000,
      });
      const note = slides > 1 ? `${fmt.label}, ${formatBytes(r.total)} in all.` : `${fmt.label}, ${describeExport(r.info)}`;
      setStatus([missedText, result.message, note].filter(Boolean).join(' ') + filled);
    } catch (err) {
      if (err instanceof ExportCanceled) {
        setStatus(mode === 'check' ? 'Size check canceled.' : 'Export canceled. Nothing was saved.');
      } else {
        const stage = err instanceof ExportError ? err.stage : 'other';
        reportError(err instanceof ExportError ? err.original : err, 'export', { stage, format });
        track('export_fail', { stage });
        setStatus(describeExportError(err, { width: preset.width, height: preset.height, format: fmt.label }));
      }
    } finally {
      setExporting(false);
      setExportStep(null);
    }
  };
  const exportPhoto = async () => {
    await runExport('save');
  };
  const checkFileSize = async () => {
    await runExport('check');
  };

  /** Web: put the edit on the clipboard as a PNG at the preset's exact size. */
  const copyPhoto = () => {
    if (!image || exporting) return;
    setExporting(true);
    setStatus(null);
    // Start the copy inside the click and hand it the render as a promise, or the browser refuses it.
    const png = drawAsImage(
      <EditorScene image={image} width={preset.width} height={preset.height} state={state} fonts={fonts} />,
      { width: preset.width, height: preset.height },
    ).then((full) => {
      if (!full) throw new Error('Rendering failed');
      return full.encodeToBase64(ImageFormat.PNG, 100);
    });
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
        .then((saved) => {
          if (!saved) setStatus('This photo’s saved copy was deleted from this device, so new changes aren’t being saved. Export to keep a copy.');
        })
        .catch((err) => {
          reportError(err, 'storage', { step: 'save-project' });
          setStatus('Couldn’t save your changes on this device. Export to keep a copy.');
        });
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
      .catch((err) => {
        reportError(err, 'storage', { step: 'open-project' });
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
    photoOpenedAt.current = nowMs();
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
    } catch (err) {
      reportError(err, 'storage', { step: 'create-project' });
      setProjectId(null);
      setSource(uri);
      setStatus('This photo couldn’t be saved as a project, but you can still edit and export it.');
    }
  };

  /** Opens a photo that arrived by drop, paste, share or file dialog, then shows its size warning if it has one. */
  const openImported = async (uri: string, warning: string | null) => {
    track('photo_open');
    await openPhoto(uri);
    if (warning) setStatus(warning);
  };
  // A photo made on another screen (the collage) opens here as a new project.
  const openImportedRef = useRef(openImported);
  useEffect(() => {
    openImportedRef.current = openImported;
  });
  useFocusEffect(
    useCallback(() => {
      const uri = takePendingPhoto();
      if (uri) void openImportedRef.current(uri, null);
    }, []),
  );
  const web = useWebImport(openImported, setStatus);
  useSharedPhoto(openImported, setStatus);

  /** A photo from the phone's library or camera, after checking it isn't too large to edit. */
  const openPicked = async (result: ImagePicker.ImagePickerResult) => {
    const asset = !result.canceled ? result.assets?.[0] : undefined;
    if (!asset) return;
    const check = checkSize(asset.width, asset.height);
    if (check.level === 'reject') {
      setStatus(check.message);
      return;
    }
    await openImported(asset.uri, check.level === 'warn' ? check.message : null);
  };

  const pickPhoto = async () => {
    if (Platform.OS === 'web') return web.choose();
    await openPicked(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 }));
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setStatus('EZMorph needs camera access to take a photo. You can allow it in your phone’s settings.');
      return;
    }
    await openPicked(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }));
  };

  // ---- AI tools ----

  useEffect(() => {
    if (tab !== 'ai' || !isPaid) return;
    getAiUsage()
      .then(setAiUsage)
      .catch(() => setAiUsage(null));
  }, [tab, isPaid]);

  /** Photo size, and the enlargement factors that stay within the upscaler's 17 megapixel limit. */
  const photoW = image?.width() ?? 0;
  const photoH = image?.height() ?? 0;
  const upscaleFactors = factorsFor(photoW, photoH);
  const chosenFactor = upscaleFactors.includes(upscaleFactor) ? upscaleFactor : upscaleFactors[0];

  /** Enlarges the photo with the Vertex AI upscaler. The result opens as a new project, like the other AI tools. */
  const runUpscale = async () => {
    if (!image || aiBusy || !chosenFactor) return;
    if (!isPaid) return router.push('/paywall');
    if (isOffline()) {
      setStatus(offlineMessage('ai'));
      return;
    }
    setAiBusy(true);
    setStatus(null);
    try {
      const result = await upscalePhoto({
        image: image.encodeToBase64(ImageFormat.JPEG, 95),
        width: photoW,
        height: photoH,
        factor: chosenFactor,
      });
      setAiUsage((prev) => ({ used: result.used, limit: result.limit, concurrent: prev?.concurrent ?? 0 }));
      await openPhoto(await aiResultUri(result.image, result.mimeType));
      edit({ rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0, panX: 0, panY: 0 }, 'ai-reset');
      setStatus('Done. Your original photo is still in Projects.');
      track('ai_edit', { op: 'upscale', ok: true });
    } catch (err) {
      track('ai_edit', { op: 'upscale', ok: false });
      if (!(err instanceof AccountError)) reportError(err, 'ai', { op: 'upscale' });
      setStatus(err instanceof AccountError ? err.message : 'Enlarging didn’t work. Try again.');
    } finally {
      setAiBusy(false);
    }
  };

  /** Sends the photo to the AI. The result opens as a new project, so the original stays in Projects. */
  const runAi = async () => {
    if (!isPaid) return router.push('/paywall');
    if (aiOp === 'upscale') return runUpscale();
    if (!image || aiBusy) return;
    const text = aiText.trim();
    if ((aiOp === 'background' || aiOp === 'remove') && !text) {
      setStatus('Describe what you want first.');
      return;
    }
    if (isOffline()) {
      setStatus(offlineMessage('ai'));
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
      setAiUsage((prev) => ({ used: result.used, limit: result.limit, concurrent: prev?.concurrent ?? 0 }));
      if (aiOp === 'cutout') {
        // The AI draws the subject on flat green; the green is made transparent here, on the device.
        const png = greenScreenToPng(result.image);
        if (!png) throw new CutoutError();
        await openPhoto(await aiResultUri(png, 'image/png'));
        setFormat('png');
      } else {
        await openPhoto(await aiResultUri(result.image, result.mimeType));
      }
      // The AI worked from the unrotated, uncropped photo, so the new one starts that way too.
      edit(
        {
          rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0, panX: 0, panY: 0,
          ...(aiOp === 'cutout' ? { background: 'transparent' as const, shadow: false } : null),
        },
        'ai-reset',
      );
      setStatus('Done. Your original photo is still in Projects.');
      track('ai_edit', { op: aiOp, ok: true });
    } catch (err) {
      track('ai_edit', { op: aiOp, ok: false });
      if (!(err instanceof AccountError)) reportError(err, 'ai', { op: aiOp });
      setStatus(
        err instanceof AccountError
          ? err.message
          : err instanceof CutoutError
            ? 'The background couldn’t be removed cleanly this time. Try again, or try a photo where the subject stands out more.'
            : 'The AI edit didn’t work. Try again.',
      );
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <SafeAreaView role="main" style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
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
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              flushSave();
              router.push('/collage');
            }}
            style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>Collage</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              flushSave();
              router.push('/batch');
            }}
            style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>Batch</Text>
          </Pressable>
          {videoToolAvailable ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                flushSave();
                router.push('/video');
              }}
              style={styles.iconBtn}>
              <Text style={styles.iconBtnText}>Video</Text>
            </Pressable>
          ) : null}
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
          onPress={() => setConfirmReset(true)}
          style={[styles.resetBtn, isOriginal && styles.iconBtnOff]}>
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

      {/* Scrolls sideways on a narrow screen instead of squeezing a tab below 44 px. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll} contentContainerStyle={styles.tabsContent}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.id }}
              aria-selected={tab === t.id}
              onPress={() => setTab(t.id)}
              style={[styles.tab, tab === t.id && styles.tabOn]}>
              <Text style={[styles.tabText, tab === t.id && { color: Colors.cream }]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelInner}>
        {tab === 'size' && (
          <>
            <Label>Fit to</Label>
            <SizePicker
              selectedId={preset.id}
              onSelect={(p) => edit({ presetId: p.id }, 'preset')}
              custom={{
                selected: preset.id === 'custom',
                sublabel: `${doc.customW}×${doc.customH}`,
                onPress: () => edit({ presetId: 'custom' }, 'preset'),
              }}
            />
            {preset.safeZone ? (
              <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>Safe zone: {preset.safeZone}</Text>
            ) : null}
            {preset.formatNote ? (
              <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.xs }]}>File types: {preset.formatNote}</Text>
            ) : null}
            {describeCheck(preset) ? (
              <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.xs }]}>{describeCheck(preset)}</Text>
            ) : null}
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
            <Label style={styles.gapTop}>Your export</Label>
            <Text style={[styles.hint, { paddingBottom: 0 }]}>
              {slides > 1 ? `${slides} files of ` : ''}
              {preset.width} × {preset.height} px, {EXPORT_FORMATS[format].label}
              {EXPORT_FORMATS[format].lossy ? `, quality up to ${quality}%` : ', lossless'}
              {maxKB && EXPORT_FORMATS[format].lossy ? `, under ${formatKB(maxKB)}` : ''}.
            </Text>
            <View style={[styles.row, styles.gapTop]}>
              <Chip
                label={exporting && exportStep === 'making' ? 'Checking…' : 'Check file size'}
                selected={false}
                onPress={checkFileSize}
              />
            </View>
            <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]} accessibilityLiveRegion="polite">
              {freshEstimate ??
                'The exact file size isn’t known until the picture is made. Check file size makes it without saving anything.'}
            </Text>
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
              <Chip label="Stretch" selected={doc.fit === 'stretch'} onPress={() => edit({ fit: 'stretch' }, 'fit')} />
            </View>
            {doc.fit === 'stretch' ? (
              <Text style={[styles.hint, { paddingBottom: 0 }]}>
                Stretch pulls the photo to the exact shape of the frame, so people and objects look squashed or
                stretched. Pick No crop or Fill frame to keep the photo in proportion.
              </Text>
            ) : null}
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
              Fill frame, or No crop or Stretch zoomed in.
            </Text>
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
            <ChipRow>
              {CROPS.map((c) => (
                <Chip
                  key={c.id}
                  label={c.label}
                  selected={doc.crop === c.id}
                  onPress={() => edit({ crop: c.id, cropX: 0, cropY: 0 }, 'crop')}
                />
              ))}
            </ChipRow>
            <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
              Match size crops to the shape of the size you picked, so nothing is stretched or padded.
            </Text>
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
              <Chip
                label="Transparent"
                selected={doc.background === 'transparent'}
                onPress={() => edit({ background: 'transparent' }, 'bg')}
              />
            </View>
            {doc.background === 'transparent' ? (
              <Text style={[styles.hint, { paddingBottom: 0, marginTop: Spacing.sm }]}>
                The checkerboard shows what will be see-through. PNG and WebP keep it.{' '}
                {format === 'jpg' ? 'JPG can’t be transparent, so a JPG export fills it with white. ' : ''}
                Anywhere the photo doesn’t cover, such as the border and any empty edges, stays see-through.
              </Text>
            ) : null}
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
            <Label style={styles.gapTop}>Border style</Label>
            <ChipRow>
              <Chip label="None" selected={doc.frame === 'none'} onPress={() => edit({ frame: 'none' }, 'frame')} />
              {FRAME_STYLES.map((s) => (
                <Chip
                  key={s.id}
                  label={s.name}
                  selected={doc.frame === s.id}
                  // A style is drawn in the border, so give it room if there is none.
                  onPress={() => edit({ frame: s.id, ...(doc.padding < 4 ? { padding: 6 } : {}) }, 'frame')}
                />
              ))}
            </ChipRow>
            {doc.frame !== 'none' && (
              <>
                <Label style={styles.gapTop}>Style color</Label>
                <View style={styles.row}>
                  {BORDER_COLORS.map((c) => (
                    <Pressable
                      key={c}
                      accessibilityRole="button"
                      accessibilityLabel={`Style color ${c}`}
                      accessibilityState={{ selected: doc.frameColor === c }}
                      onPress={() => edit({ frameColor: c }, 'frame-color')}
                      style={[styles.swatch, { backgroundColor: c }, doc.frameColor === c && styles.swatchOn]}
                    />
                  ))}
                </View>
              </>
            )}
          </>
        )}

        {tab === 'filter' && (
          <>
            <Label>Styles</Label>
            <ChipRow>
              {STYLE_PRESETS.map((p) => (
                <Chip
                  key={p.id}
                  label={p.name}
                  selected={doc.look === p.look && JSON.stringify(adj) === JSON.stringify({ ...NO_ADJUSTMENTS, ...p.adj })}
                  onPress={() => {
                    setLookCat(null);
                    edit({ look: p.look, lookStrength: p.strength, adj: { ...NO_ADJUSTMENTS, ...p.adj } }, `style-${p.id}`);
                  }}
                />
              ))}
            </ChipRow>
            <Label style={styles.gapTop}>Filters · {LOOK_CATEGORIES.reduce((n, c) => n + looksIn(c).length, 0)}</Label>
            <ChipRow>
              {LOOK_CATEGORIES.map((c) => (
                <Chip key={c} label={c} selected={c === (lookCat ?? categoryOfLook(doc.look))} onPress={() => setLookCat(c)} />
              ))}
            </ChipRow>
            <ChipRow style={styles.gapTop}>
              {looksIn(lookCat ?? categoryOfLook(doc.look)).map((l) => (
                <Chip key={l.id} label={l.name} selected={doc.look === l.id} onPress={() => edit({ look: l.id }, 'look')} />
              ))}
            </ChipRow>
            {doc.look !== 'original' ? (
              <SliderRow label="Filter strength" value={doc.lookStrength} min={0} max={100} unit="%" onChange={(v) => edit({ lookStrength: Math.round(v) }, 'look-strength')} />
            ) : null}
            <Label style={styles.gapTop}>Adjust</Label>
            <SliderRow label="Exposure" value={adj.exposure} min={-100} max={100} onChange={(v) => setAdj({ exposure: v }, 'adj-exposure')} />
            <SliderRow label="Brightness" value={adj.brightness} min={-100} max={100} onChange={(v) => setAdj({ brightness: v }, 'adj-brightness')} />
            <SliderRow label="Contrast" value={adj.contrast} min={-100} max={100} onChange={(v) => setAdj({ contrast: v }, 'adj-contrast')} />
            <SliderRow label="Saturation" value={adj.saturation} min={-100} max={100} onChange={(v) => setAdj({ saturation: v }, 'adj-saturation')} />
            <SliderRow label="Warmth" value={adj.warmth} min={-100} max={100} onChange={(v) => setAdj({ warmth: v }, 'adj-warmth')} />
            <SliderRow label="Tint" value={adj.tint} min={-100} max={100} onChange={(v) => setAdj({ tint: v }, 'adj-tint')} />
            <SliderRow label="Clarity" value={adj.clarity} min={-100} max={100} onChange={(v) => setAdj({ clarity: v }, 'adj-clarity')} />
            <SliderRow label="Fade" value={adj.fade} min={0} max={100} onChange={(v) => setAdj({ fade: v }, 'adj-fade')} />
            <SliderRow label="Grain" value={adj.grain} min={0} max={100} onChange={(v) => setAdj({ grain: v }, 'adj-grain')} />
            <SliderRow label="Vignette" value={adj.vignette} min={0} max={100} onChange={(v) => setAdj({ vignette: v }, 'adj-vignette')} />
            <SliderRow label="Sharpen" value={adj.sharpen} min={0} max={100} onChange={(v) => setAdj({ sharpen: v }, 'adj-sharpen')} />
            <View style={styles.row}>
              <Chip
                label="Reset filter and adjustments"
                selected={false}
                onPress={() => {
                  setLookCat(null);
                  edit({ look: 'original', lookStrength: 100, adj: NO_ADJUSTMENTS }, 'adj-reset');
                }}
              />
            </View>
          </>
        )}

        {tab === 'text' && (
          <>
            <View style={styles.row}>
              {layers
                .filter((l): l is TextLayer => l.kind === 'text')
                .map((l) => (
                  <Chip
                    key={l.id}
                    label={l.text.trim().slice(0, 14) || 'Empty text'}
                    selected={l.id === selectedId}
                    onPress={() => setSelectedId(l.id)}
                  />
                ))}
              <Chip label="+ Add text" selected={false} onPress={() => addLayer(newText(slides, layers.length))} />
            </View>
            {selected?.kind === 'text' ? (
              <TextControls
                layer={selected}
                update={(patch, key = 'text') => updateLayer(selected.id, patch, key)}
                onCenter={() => centerLayer(selected)}
                onDelete={() => deleteLayer(selected.id)}
              />
            ) : (
              <Text style={[styles.hint, styles.gapTop]}>
                Add text, or press text on the photo to edit it. Drag it on the photo to move it.
              </Text>
            )}
          </>
        )}

        {tab === 'stickers' && (
          <>
            <Label>Shapes</Label>
            <View style={styles.row}>
              {SHAPES.map((d) => (
                <Pressable
                  key={d.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${d.name}`}
                  onPress={() => addLayer(newShape(d.id, slides, layers.length))}
                  style={styles.stickerBtn}>
                  <Text style={styles.stickerGlyph}>{d.glyph}</Text>
                </Pressable>
              ))}
            </View>
            <Label style={styles.gapTop}>Emoji</Label>
            <View style={styles.row}>
              {EMOJI.map((e) => (
                <Pressable
                  key={e}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${e} sticker`}
                  onPress={() => addLayer(newEmoji(e, slides, layers.length))}
                  style={styles.stickerBtn}>
                  <Text style={styles.emojiGlyph}>{e}</Text>
                </Pressable>
              ))}
            </View>
            {selected && selected.kind !== 'text' ? (
              <>
                <Label style={styles.gapTop}>Selected sticker</Label>
                <SliderRow
                  label="Size"
                  value={selected.size}
                  min={4}
                  max={100}
                  unit="%"
                  onChange={(size) => updateLayer(selected.id, { size }, 'size')}
                />
                <SliderRow
                  label="Rotation"
                  value={selected.rotation}
                  min={-180}
                  max={180}
                  unit="°"
                  onChange={(rotation) => updateLayer(selected.id, { rotation }, 'rotation')}
                />
                {selected.kind === 'shape' ? (
                  <ColorRow
                    label="Color"
                    value={selected.color}
                    onChange={(color) => updateLayer(selected.id, { color }, `color-${color}`)}
                  />
                ) : null}
                <View style={[styles.row, styles.gapTop]}>
                  <Chip label="Center" selected={false} onPress={() => centerLayer(selected)} />
                  <Chip label="Delete" selected={false} onPress={() => deleteLayer(selected.id)} />
                </View>
              </>
            ) : (
              <Text style={[styles.hint, styles.gapTop]}>Tap a sticker to add it, then drag it on the photo.</Text>
            )}
          </>
        )}

        {tab === 'ai' && !isPaid && (
          <>
            <Label>AI tools</Label>
            <Text style={styles.aiText}>
              AI Expand, background removal, background swap, object removal and Enlarge need a paid plan. Everything else
              in EZMorph stays free.
            </Text>
            <Button label="See paid plans" onPress={() => router.push('/paywall')} />
          </>
        )}

        {tab === 'ai' && isPaid && (
          <>
            <Label>AI tools</Label>
            <View style={styles.row}>
              {AI_TOOLS.map((t) => (
                <Chip key={t.id} label={t.label} selected={aiOp === t.id} onPress={() => setAiOp(t.id)} />
              ))}
            </View>
            <Text style={styles.aiText}>{AI_TOOLS.find((t) => t.id === aiOp)?.blurb}</Text>
            {aiOp === 'expand' && (
              <Text style={styles.hint}>Expands to the {label} shape you picked on the Size tab.</Text>
            )}
            {AI_TOOLS.find((t) => t.id === aiOp)?.field && (
              <>
                <Label>{AI_TOOLS.find((t) => t.id === aiOp)?.field?.label}</Label>
                <TextInput
                  value={aiText}
                  onChangeText={setAiText}
                  placeholder={AI_TOOLS.find((t) => t.id === aiOp)?.field?.placeholder}
                  placeholderTextColor={Colors.muted}
                  maxLength={200}
                  style={styles.input}
                  accessibilityLabel={AI_TOOLS.find((t) => t.id === aiOp)?.field?.label}
                />
              </>
            )}
            {aiOp === 'upscale' &&
              (upscaleFactors.length > 0 ? (
                <>
                  <Label>Enlarge by</Label>
                  <ChipRow>
                    {UPSCALE_FACTORS.filter((f) => upscaleFactors.includes(f.id)).map((f) => (
                      <Chip key={f.id} label={f.label} selected={chosenFactor === f.id} onPress={() => setUpscaleFactor(f.id)} />
                    ))}
                  </ChipRow>
                  {chosenFactor ? (
                    <Text style={styles.hint}>
                      {photoW} × {photoH} becomes {photoW * scaleOf(chosenFactor)} × {photoH * scaleOf(chosenFactor)}.
                    </Text>
                  ) : null}
                </>
              ) : (
                <Text style={styles.hint}>
                  {image
                    ? `This photo is already large (${((photoW * photoH) / 1_000_000).toFixed(1)} megapixels). Enlarging works on photos up to about ${MAX_ENLARGEABLE_MP} megapixels.`
                    : 'Choose a photo first.'}
                </Text>
              ))}
            <Button
              label={aiBusy ? 'Working… this can take a minute' : aiOp === 'upscale' ? 'Enlarge photo' : 'Apply with AI'}
              onPress={runAi}
              disabled={!image || aiBusy || (aiOp === 'upscale' && !chosenFactor)}
            />
            <Text style={styles.hint}>
              {aiUsage ? `AI edits this month: ${aiUsage.used} of ${aiUsage.limit}. ` : ''}
              {aiOp === 'upscale'
                ? 'Your photo is sent to Google Cloud’s Vertex AI to be enlarged. We don’t store it, and Google may keep it for a limited time to check for misuse. This uses one AI edit, and a failed one isn’t counted.'
                : 'Your photo is sent to Google’s Gemini AI for this edit only. We don’t store it, and Google keeps it for a limited time to check for misuse. A failed edit isn’t counted.'}
            </Text>
            <ReportAiResult op={aiOp} />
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
        {Platform.OS !== 'web' ? (
          <Button label="Camera" variant="secondary" onPress={takePhoto} style={{ flex: 1 }} />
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
        {exporting && exportStep === 'making' ? (
          <Button
            label="Cancel"
            variant="secondary"
            onPress={() => {
              cancelExport.current = true;
            }}
            style={{ flex: 1 }}
            accessibilityHint="Stops making the file. Nothing is saved."
          />
        ) : null}
        <Button
          label={exporting ? (exportStep === 'saving' ? 'Saving…' : 'Exporting…') : slides > 1 ? `Export ${slides} slides` : 'Export'}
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
      {web.dragging ? (
        <View pointerEvents="none" style={styles.dropZone}>
          <Text style={styles.dropText}>Drop a photo to edit</Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

/**
 * Number field for a custom size, typed in px, in or cm. Reports whole pixels (the limits are applied by
 * the caller) when the field loses focus or Enter is pressed. Text that isn't a number, or that shows the
 * same size again, changes nothing and the field goes back to the current value.
 */
function SizeInput({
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

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (
    <>
      <Label style={styles.gapTop}>{label}</Label>
      <View style={styles.row}>
        {TEXT_COLORS.map((c) => (
          <Pressable
            key={c}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${c}`}
            accessibilityState={{ selected: value === c }}
            onPress={() => onChange(c)}
            style={[styles.swatch, { backgroundColor: c }, value === c && styles.swatchOn]}
          />
        ))}
      </View>
    </>
  );
}

/** Controls for one text layer. */
function TextControls({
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
  return (
    <>
      <TextInput
        accessibilityLabel="Text"
        value={layer.text}
        onChangeText={(text) => update({ text }, 'text-typing')}
        placeholder="Type your text"
        placeholderTextColor={Colors.muted}
        maxLength={200}
        multiline
        style={[styles.input, styles.gapTop, { paddingVertical: Spacing.sm }]}
      />
      <Label style={styles.gapTop}>Font</Label>
      <ChipRow>
        {TEXT_FONTS.map((f) => (
          <Chip key={f.id} label={f.name} selected={layer.fontId === f.id} onPress={() => update({ fontId: f.id }, `font-${f.id}`)} />
        ))}
      </ChipRow>
      <SliderRow label="Size" value={layer.size} min={3} max={24} unit="%" onChange={(size) => update({ size }, 'size')} />
      <ColorRow label="Color" value={layer.color} onChange={(color) => update({ color }, `color-${color}`)} />
      <Label style={styles.gapTop}>Align</Label>
      <View style={styles.row}>
        {(['left', 'center', 'right'] as const).map((a) => (
          <Chip key={a} label={a[0].toUpperCase() + a.slice(1)} selected={layer.align === a} onPress={() => update({ align: a }, `align-${a}`)} />
        ))}
      </View>
      <Label style={styles.gapTop}>Shape behind text</Label>
      <View style={styles.row}>
        {TEXT_SHAPES.map((t) => (
          <Chip key={t.id} label={t.label} selected={layer.shape === t.id} onPress={() => update({ shape: t.id }, `shape-${t.id}`)} />
        ))}
      </View>
      {layer.shape !== 'none' ? (
        <ColorRow label="Shape color" value={layer.shapeColor} onChange={(shapeColor) => update({ shapeColor }, `shape-color-${shapeColor}`)} />
      ) : null}
      <Label style={styles.gapTop}>Style</Label>
      <View style={styles.row}>
        <Chip label="Outline" selected={layer.outline} onPress={() => update({ outline: !layer.outline }, `outline-${Date.now()}`)} />
        <Chip label="Shadow" selected={layer.shadow} onPress={() => update({ shadow: !layer.shadow }, `shadow-${Date.now()}`)} />
      </View>
      <SliderRow label="Rotation" value={layer.rotation} min={-180} max={180} unit="°" onChange={(rotation) => update({ rotation }, 'rotation')} />
      <View style={[styles.row, styles.gapTop]}>
        <Chip label="Center" selected={false} onPress={onCenter} />
        <Chip label="Delete" selected={false} onPress={onDelete} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  topActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.xs },
  iconBtn: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.sm },
  iconBtnOff: { opacity: 0.35 },
  iconBtnText: { color: Colors.muted, fontWeight: '700' },
  iconGlyph: { color: Colors.cream, fontSize: 22, fontWeight: '700' },
  times: { color: Colors.muted, fontSize: 18, paddingBottom: 12 },
  hint: { color: Colors.muted, fontSize: 12, paddingBottom: 14 },
  sizeInput: { width: 96, textAlign: 'center', fontVariant: ['tabular-nums'] },
  meta: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: Spacing.sm, paddingBottom: Spacing.xs },
  // 44 px target; the negative margin keeps the row as tall as before.
  resetBtn: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', marginVertical: -14 },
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
  tabsScroll: { flexGrow: 0 },
  tabsContent: { flexGrow: 1 },
  tabs: { flexGrow: 1, flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: Colors.line },
  tab: {
    flexGrow: 1,
    minHeight: 46,
    minWidth: 48,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderColor: 'transparent',
  },
  tabOn: { borderColor: Colors.ember },
  tabText: { color: Colors.muted, fontWeight: '700', fontSize: 14 },
  panel: { maxHeight: 250, backgroundColor: Colors.panel },
  panelInner: { padding: Spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gapTop: { marginTop: Spacing.lg },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: Colors.line },
  swatchOn: { borderColor: Colors.emberHot, transform: [{ scale: 1.08 }] },
  stickerBtn: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerGlyph: { color: Colors.cream, fontSize: 22 },
  emojiGlyph: { fontSize: 26 },
  aiText: { color: Colors.muted, lineHeight: 21 },
  input: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.edge,
    backgroundColor: Colors.ink,
    color: Colors.cream,
    paddingHorizontal: Spacing.md,
    fontSize: 16,
  },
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

