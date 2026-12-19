import {
  Image as SkiaImage,
  ImageFormat,
  drawAsImage,
  useFonts,
  useImage,
  type SkImage,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CompareImages } from '@/components/CompareSlider';
import { IconButton } from '@/components/IconButton';
import { useLayoutMode } from '@/components/layout/useLayoutMode';
import { ToolDock } from '@/components/layout/ToolDock';
import { Workspace } from '@/components/layout/Workspace';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SpecBar } from '@/components/SpecBar';
import { Button, Chip } from '@/components/ui';
import type { SizeGroup, SizePreset } from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { MAX_OUTPUT_PIXELS } from '@/features/ai/upscale';
import { CropGrid } from '@/features/editor/CropGrid';
import { EditorCanvas, placeLayers, type EditState, type Rotation } from '@/features/editor/EditorCanvas';
import { START_DOC, editStateFromDoc, originalSizePatch, restoreDoc, startDocFor, type Doc } from '@/features/editor/doc';
import { EditorProvider, isResizeSub, useEditor, type EditorApi, type ResizeSub, type UpscaleDone } from '@/features/editor/EditorContext';
import { FONT_SOURCES } from '@/features/editor/fonts';
import { clamp01, hitTest, type Layer, type TextLayer } from '@/features/editor/layers';
import { buildMatrix, type Adjustments } from '@/features/editor/looks';
import { canCopyImage, copyImage, saveAndShare, saveAndShareMany } from '@/features/editor/saveImage';
import { DEFAULT_QUALITY, EXPORT_FORMATS, type ExportFormat } from '@/features/editor/exportFormat';
import { MAX_CUSTOM_KB, MIN_CUSTOM_KB, describeExport, formatBytes } from '@/features/sizes/targetSize';
import { fitLayout, croppedSize, panFromDrag, pinchZoom } from '@/features/editor/fit';
import { useHistory } from '@/features/editor/useHistory';
import { isToolId, type ToolId } from '@/features/editor/tools';
import { fileBytes } from '@/features/editor/fileSize';
import { useSizeEstimate } from '@/features/editor/useSizeEstimate';
import { AiPanel } from '@/features/editor/panels/AiPanel';
import { BorderPanel } from '@/features/editor/panels/BorderPanel';
import { CompressPanel } from '@/features/editor/panels/CompressPanel';
import { FilterPanel } from '@/features/editor/panels/FilterPanel';
import { ResizePanel } from '@/features/editor/panels/ResizePanel';
import { StickersPanel } from '@/features/editor/panels/StickersPanel';
import { TextPanel } from '@/features/editor/panels/TextPanel';
import { UpscalePanel } from '@/features/editor/panels/UpscalePanel';
import { encodeImage } from '@/features/export/encodeImage';
import { renderEdit, renderSlide, skiaEncoder } from '@/features/export/render';
import { closestAspect, getAiUsage, runAiEdit, upscalePhoto, type AiOp, type AiUsage } from '@/features/ai';
import { factorsFor, type UpscaleFactor } from '@/features/ai/upscale';
import { aiResultUri } from '@/features/ai/resultUri';
import { usePhotoPicker } from '@/features/import/usePhotoPicker';
import { createProject, deleteProject, loadProject, saveProject } from '@/features/projects/store';
import { originalOutputSize } from '@/features/sizes/originalSize';
import { resolvePreset } from '@/features/sizes/resolvePreset';
import { AccountError } from '@/lib/account';
import { useSession } from '@/lib/session';

/** Longest side of the photo sent to the AI. Keeps uploads small and fast. */
const AI_SEND_PX = 2048;

/** Autosave waits this long after the last change. */
const SAVE_DELAY_MS = 600;
/** Longest side of a project's preview thumbnail, in pixels. */
const THUMB_PX = 360;
/** Space kept clear around the preview inside the canvas area. */
const STAGE_MARGIN = 16;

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

/**
 * The preview: the Skia canvas sized to fit the space it is given, with the photo and layer touch handling on top.
 * Lives in its own component because the workspace shell measures the space and hands it in.
 */
function Stage({ box }: { box: { w: number; h: number } }) {
  const { doc, edit, image, preset, state, fonts, selected, setSelectedId, updateLayer, setTool, tool, sub } = useEditor();
  const { layers, slides } = doc;
  const fullW = preset.width * slides;

  // Fit the chosen output shape (all slides of a carousel) inside the space available for the preview.
  const ratio = fullW / preset.height;
  const aw = Math.max(0, Math.floor(box.w - 2 * STAGE_MARGIN));
  const ah = Math.max(0, Math.floor(box.h - 2 * STAGE_MARGIN));
  const pw = aw && ah ? Math.min(aw, ah * ratio) : 0;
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

  return (
    <View style={styles.stage}>
      <View style={[styles.frame, { width: pw, height: ph }]}>
        <EditorCanvas image={image} width={pw} height={ph} state={state} fonts={fonts} selected={selectedBox} />
        {Array.from({ length: slides - 1 }, (_, i) => (
          <View key={i} pointerEvents="none" style={[styles.slideLine, { left: ((i + 1) * pw) / slides }]} />
        ))}
        {tool === 'resize' && sub === 'crop' ? <CropGrid /> : null}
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
            setTool(l.kind === 'text' ? 'text' : 'stickers');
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
  );
}

export default function Editor() {
  const router = useRouter();
  const params = useLocalSearchParams<{ project?: string; tool?: string; sub?: string; notice?: string }>();
  const { user } = useSession();
  const owner = user?.id ?? null;
  const mode = useLayoutMode();
  const [source, setSource] = useState<string | number | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  // A message passed in the address (such as a large-photo warning from Home) shows once.
  const [status, setStatus] = useState<string | null>(params.notice ?? null);
  const pendingNotice = useRef<string | null>(params.notice ?? null);
  // Set once a photo is being opened here, so a share that arrives at the editor isn't sent back to Home.
  const opening = useRef(false);
  // The photo and project that last opened fine, to go back to when a new photo can't be decoded.
  const lastGood = useRef<{ source: string | number | null; projectId: string | null }>({ source: null, projectId: null });
  // Projects this visit made from a chosen photo. Only those are thrown away when their photo can't be decoded.
  const createdHere = useRef(new Set<string>());
  const projectIdRef = useRef<string | null>(null);
  useEffect(() => {
    projectIdRef.current = projectId;
  }, [projectId]);
  const image = useImage(source, () => {
    const back = lastGood.current;
    const failed = projectIdRef.current;
    const discard = owner !== null && failed !== null && failed !== back.projectId && createdHere.current.has(failed);
    if (discard) deleteProject(owner, failed).catch(() => {});
    // With nothing to go back to the editor stays open, so the message below isn't lost to the Home redirect.
    if (back.source === null) opening.current = true;
    setProjectId(back.projectId);
    setSource(back.source);
    router.setParams({ project: back.projectId ?? undefined });
    const kept = failed !== null && failed !== back.projectId && !discard;
    setStatus(
      `This photo couldn’t be opened. It may be too large or damaged.${kept ? ' It stays in My images.' : ''}${
        back.source === null ? '' : ' Your last photo is back on screen.'
      }`,
    );
  });
  // The image that was showing when a new photo was chosen. Until a different one
  // has loaded, autosave waits, so a new project never gets the old photo's thumbnail.
  const [staleImage, setStaleImage] = useState<SkImage | null>(null);
  const imageReady = image !== null && image !== staleImage;
  useEffect(() => {
    if (imageReady) lastGood.current = { source, projectId };
  }, [imageReady, source, projectId]);

  // Which tool is open, and Size or Crop inside Resize. They follow the address (the rail changes it) and
  // the dock changes both, so a reload or a shared link opens the same tool.
  const paramTool = isToolId(params.tool) ? params.tool : null;
  const paramSub = isResizeSub(params.sub) ? params.sub : null;
  const [tool, setToolState] = useState<ToolId>(paramTool ?? 'resize');
  const [sub, setSub] = useState<ResizeSub>(paramSub ?? 'size');
  const [seen, setSeen] = useState({ tool: paramTool, sub: paramSub });
  if (seen.tool !== paramTool || seen.sub !== paramSub) {
    setSeen({ tool: paramTool, sub: paramSub });
    if (paramTool && paramTool !== seen.tool) setToolState(paramTool);
    if (paramSub && paramSub !== seen.sub) setSub(paramSub);
  }
  const setTool = (id: ToolId) => {
    setToolState(id);
    router.setParams({ tool: id });
  };

  // The editor works on a saved project. Without one (and no photo on its way in), Home is the place to start.
  useEffect(() => {
    if (!params.project && !opening.current) router.replace('/home' as never);
  }, [params.project, router]);
  useEffect(() => {
    if (params.notice) router.setParams({ notice: undefined });
  }, [params.notice, router]);

  const history = useHistory<Doc>(START_DOC);
  const doc = history.value;
  const edit = history.update;
  const { undo, redo, reset } = history;
  const [confirmReset, setConfirmReset] = useState(false);
  // What Reset goes back to: the doc this visit's tool and tab start from, not a guess from the current size.
  const [startDoc, setStartDoc] = useState<Doc>(() => startDocFor(paramTool ?? undefined, paramSub ?? undefined));
  const atStart = JSON.stringify(doc) === JSON.stringify(startDoc);
  /** Puts every edit back to the starting values (the photo stays). One undoable step. */
  const resetEdits = () => {
    setConfirmReset(false);
    edit(startDoc, 'reset');
  };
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
  // The photo as it was before an enlargement, and the photo the enlargement produced, for the before/after view.
  const [upscaleRun, setUpscaleRun] = useState<{
    beforeSource: string | number;
    beforeW: number;
    beforeH: number;
    afterSource: string | number;
  } | null>(null);
  // The tool whose before/after view is on. The view shows only while that tool is the open one.
  const [compareFor, setCompareFor] = useState<ToolId | null>(null);
  const compare = compareFor === tool;
  const setCompare = (on: boolean) => setCompareFor(on ? tool : null);
  // What the last export saved, with the settings it was made from, so its size is only shown while those still hold.
  const [lastExport, setLastExport] = useState<{ sig: string; bytes: number } | null>(null);
  // Size of the photo's own file, read only while Compress is open.
  const [fileSize, setFileSize] = useState<{ source: string | number | null; bytes: number | null } | null>(null);

  const fonts = useFonts(FONT_SOURCES);
  const { adj, layers } = doc;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = layers.find((l) => l.id === selectedId) ?? null;

  const matrix = useMemo(() => buildMatrix(doc.look, adj), [doc.look, adj]);
  const state = editStateFromDoc(doc, matrix);
  // The photo's own output size, for the Original size choice. Not known until the photo is decoded.
  const original = image ? originalOutputSize(image.width(), image.height(), doc.rotation, state.crop, MAX_OUTPUT_PIXELS) : null;
  const preset: SizePreset = resolvePreset(doc, original);
  const slides = doc.slides;
  const fullW = preset.width * slides;
  const label = slides > 1 ? `${preset.short} · ${slides} slides` : preset.short;

  // ---- File size: measured on the real encode while Compress is open ----
  const estimate = useSizeEstimate({ image, state, fonts, preset, slides, settings: { format, quality, maxKB }, enabled: tool === 'compress' });
  const exportSig = JSON.stringify([source, doc, format, quality, maxKB]);
  const lastExportBytes = lastExport && lastExport.sig === exportSig ? lastExport.bytes : null;
  const needFileSize = tool === 'compress';
  useEffect(() => {
    if (!needFileSize) return;
    let cancelled = false;
    fileBytes(source).then((bytes) => {
      if (!cancelled) setFileSize({ source, bytes });
    });
    return () => {
      cancelled = true;
    };
  }, [needFileSize, source]);
  const originalBytes = fileSize && fileSize.source === source ? fileSize.bytes : null;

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
      setLastExport({ sig: exportSig, bytes: info.bytes });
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

  // Open the project named in the address (from Home, My images, or a web refresh).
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
        setStartDoc(startDocFor(paramTool ?? undefined, paramSub ?? undefined));
        reset(restored);
        setStatus(pendingNotice.current);
        pendingNotice.current = null;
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
  const openPhoto = async (uri: string): Promise<string> => {
    opening.current = true;
    flushSave();
    setStatus(null);
    setStaleImage(image);
    if (!owner) {
      setProjectId(null);
      setSource(uri);
      return uri;
    }
    try {
      // Keep the current style: a new photo starts with the settings already chosen.
      const p = await createProject(owner, uri, { doc, label });
      createdHere.current.add(p.meta.id);
      lastSaved.current = null;
      setProjectId(p.meta.id);
      setSource(p.imageUri);
      router.setParams({ project: p.meta.id });
      return p.imageUri;
    } catch {
      setProjectId(null);
      setSource(uri);
      setStatus('This photo couldn’t be saved as a project, but you can still edit and export it.');
      return uri;
    }
  };

  // The editor stays mounted under Projects and Collage, so only the focused screen may take a pasted, dropped or shared photo.
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
      };
    }, []),
  );

  /** Opens a photo that arrived by drop, paste, share or file dialog, then shows its size warning if it has one. */
  const openImported = async (uri: string, warning: string | null) => {
    if (!focused.current) return;
    await openPhoto(uri);
    if (warning) setStatus(warning);
  };
  const picker = usePhotoPicker(openImported, (message) => {
    if (focused.current) setStatus(message);
  });

  // ---- AI tools ----

  useEffect(() => {
    if (tool !== 'ai' && tool !== 'upscale') return;
    getAiUsage()
      .then(setAiUsage)
      .catch(() => setAiUsage(null));
  }, [tool]);

  /** Photo size, and the enlargement factors that stay within the upscaler's 17 megapixel limit. */
  const photoW = image?.width() ?? 0;
  const photoH = image?.height() ?? 0;
  const upscaleFactors = factorsFor(photoW, photoH);
  const chosenFactor = upscaleFactors.includes(upscaleFactor) ? upscaleFactor : upscaleFactors[0];
  // Only while the enlarged photo is the open one and has loaded; any other photo, or a failed run, shows no comparison.
  const upscaleDone: UpscaleDone | null =
    upscaleRun && image && imageReady && source === upscaleRun.afterSource
      ? { beforeW: upscaleRun.beforeW, beforeH: upscaleRun.beforeH, afterW: photoW, afterH: photoH }
      : null;

  /** Enlarges the photo with the Vertex AI upscaler. The result opens as a new project, like the other AI tools. */
  const runUpscale = async () => {
    if (!image || aiBusy || !chosenFactor || source === null) return;
    const before = { source, w: photoW, h: photoH };
    setAiBusy(true);
    setStatus(null);
    setUpscaleRun(null);
    try {
      const result = await upscalePhoto({
        image: image.encodeToBase64(ImageFormat.JPEG, 95),
        width: photoW,
        height: photoH,
        factor: chosenFactor,
      });
      setAiUsage({ used: result.used, limit: result.limit });
      const afterSource = await openPhoto(await aiResultUri(result.image, result.mimeType));
      // The enlarged photo is saved at its own size, so the output follows it.
      edit(
        { ...originalSizePatch(doc), rotation: 0, flipH: false, flipV: false, crop: 'original', cropX: 0, cropY: 0, panX: 0, panY: 0 },
        'ai-reset',
      );
      setUpscaleRun({ beforeSource: before.source, beforeW: before.w, beforeH: before.h, afterSource });
      setCompareFor('upscale');
      setStatus('Done. Your original photo is still in My images.');
    } catch (err) {
      setStatus(err instanceof AccountError ? err.message : 'Enlarging didn’t work. Try again.');
    } finally {
      setAiBusy(false);
    }
  };

  /** Sends the photo to the AI. The result opens as a new project, so the original stays in My images. */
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
      setStatus('Done. Your original photo is still in My images.');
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
    photoUri: source,
    original,
    tool,
    setTool,
    sub,
    setSub,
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
    estimate,
    originalBytes,
    compare,
    setCompare,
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
    upscaleDone,
  };

  const goBack = () => {
    flushSave();
    if (router.canGoBack()) router.back();
    else router.replace('/home' as never);
  };

  const title = slides > 1 ? `${preset.name} · ${slides} slides` : preset.name;
  const canCopy = slides === 1 && canCopyImage();
  const exportLabel = exporting ? 'Exporting…' : slides > 1 ? `Export ${slides} slides` : 'Export';

  const specBar = (
    <View>
      <View style={styles.specRow}>
        <View style={styles.specText}>
          {/* A size is shown only when it was measured for these settings; a carousel's line is per slide, so it has none. */}
          <SpecBar
            width={preset.width}
            height={preset.height}
            format={format}
            quality={EXPORT_FORMATS[format].lossy ? quality : null}
            bytes={slides > 1 ? null : tool === 'compress' ? estimate.bytes : lastExportBytes}
            estimating={slides === 1 && tool === 'compress' && estimate.estimating}
            slides={slides}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset all edits"
          aria-disabled={atStart}
          disabled={atStart}
          hitSlop={4}
          onPress={() => setConfirmReset(true)}
          style={[styles.resetBtn, atStart && styles.off]}>
          <Text style={styles.resetLink}>Reset</Text>
        </Pressable>
      </View>
      {confirmReset && !atStart ? (
        <View style={styles.resetConfirm} accessibilityLiveRegion="polite">
          <Text style={styles.resetText}>Reset every edit on this photo? You can undo it.</Text>
          <Chip label="Reset" selected onPress={resetEdits} />
          <Chip label="Keep" selected={false} action onPress={() => setConfirmReset(false)} />
        </View>
      ) : null}
    </View>
  );

  const exportButton = (
    <PrimaryButton
      label={exportLabel}
      disabled={!image || exporting}
      onPress={exportPhoto}
      style={mode === 'phone' ? { flex: 1 } : undefined}
      accessibilityHint={
        slides > 1
          ? `Saves ${slides} ${EXPORT_FORMATS[format].label} files, each ${preset.width} by ${preset.height}, in posting order`
          : `Saves a ${preset.width} by ${preset.height} ${EXPORT_FORMATS[format].label} and opens sharing`
      }
    />
  );
  const actions =
    mode === 'phone' ? (
      <View style={styles.actionRow}>
        <IconButton icon="upload" label="Choose photo" onPress={picker.choose} />
        {picker.canCamera ? <IconButton icon="camera" label="Camera" onPress={picker.camera} /> : null}
        {canCopy ? <IconButton icon="copy" label="Copy" disabled={!image || exporting} onPress={copyPhoto} /> : null}
        {exportButton}
      </View>
    ) : (
      <>
        <View style={styles.actionRow}>
          <Button label="Choose photo" variant="secondary" onPress={picker.choose} style={styles.secondary} />
          {picker.canCamera ? <Button label="Camera" variant="secondary" onPress={picker.camera} style={styles.secondary} /> : null}
          {canCopy ? (
            <Button
              label="Copy"
              variant="secondary"
              disabled={!image || exporting}
              onPress={copyPhoto}
              style={styles.secondary}
              accessibilityHint={`Copies a ${preset.width} by ${preset.height} PNG to the clipboard`}
            />
          ) : null}
        </View>
        {exportButton}
      </>
    );

  const renderCanvas = (box: { w: number; h: number }) => {
    if (compare && tool === 'compress' && image) {
      const { bytes, estimating, lastUris } = estimate;
      if (!lastUris) {
        return (
          <View style={styles.stage}>
            <Text style={styles.waiting}>{estimating ? 'Estimating…' : 'Couldn’t measure this photo. Try another format.'}</Text>
          </View>
        );
      }
      const measured = !estimating && bytes !== null;
      return (
        <CompareImages
          box={box}
          ratio={preset.width / preset.height}
          left={lastUris.full}
          right={lastUris.compressed}
          leftLabel={`Full quality · ${measured ? formatBytes(estimate.fullBytes ?? bytes) : 'Estimating…'}`}
          rightLabel={`Compressed · ${measured ? formatBytes(bytes) : 'Estimating…'}`}
          busy={estimating}
        />
      );
    }
    if (compare && tool === 'upscale' && upscaleRun && upscaleDone) {
      return (
        <CompareImages
          box={box}
          ratio={upscaleDone.afterW / upscaleDone.afterH}
          left={upscaleRun.beforeSource}
          right={upscaleRun.afterSource}
          leftLabel={`Before ${upscaleDone.beforeW} × ${upscaleDone.beforeH} px`}
          rightLabel={`After ${upscaleDone.afterW} × ${upscaleDone.afterH} px`}
        />
      );
    }
    return <Stage box={box} />;
  };

  return (
    <EditorProvider value={api}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
        <Workspace
          title={title}
          onBack={goBack}
          headerRight={
            <>
              <IconButton icon="undo" label="Undo" disabled={!history.canUndo} onPress={undo} />
              <IconButton icon="redo" label="Redo" disabled={!history.canRedo} onPress={redo} />
            </>
          }
          renderCanvas={renderCanvas}
          specBar={specBar}
          active={tool}
          dock={<ToolDock value={tool} onChange={setTool} />}
          panel={
            <>
              {tool === 'resize' && <ResizePanel />}
              {tool === 'compress' && <CompressPanel />}
              {tool === 'upscale' && <UpscalePanel />}
              {tool === 'ai' && <AiPanel />}
              {tool === 'border' && <BorderPanel />}
              {tool === 'filter' && <FilterPanel />}
              {tool === 'text' && <TextPanel />}
              {tool === 'stickers' && <StickersPanel />}
            </>
          }
          actions={actions}
          status={status}
          project={projectId}
        />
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
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  waiting: { color: Colors.muted, fontSize: 15, fontWeight: '600' },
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
  specRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.lg },
  specText: { flex: 1, minWidth: 0 },
  resetBtn: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  resetLink: { color: Colors.cream, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  resetConfirm: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  resetText: { color: Colors.cream, fontSize: 13, flexShrink: 1 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  secondary: { flex: 1, minHeight: 44, paddingHorizontal: Spacing.md },
  dropZone: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    margin: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: Colors.emberHot,
    backgroundColor: Colors.scrim,
  },
  dropText: { color: Colors.cream, fontSize: 20, fontWeight: '700' },
});
