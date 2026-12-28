import {
  Image as SkiaImage,
  ImageFormat,
  useFonts,
  useImage,
  type SkImage,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { PixelRatio, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CompareImages } from '@/components/CompareSlider';
import { IconButton } from '@/components/IconButton';
import { HoverPressable } from '@/components/HoverPressable';
import { drawImage } from '@/lib/drawImage';
import { useLayoutMode } from '@/components/layout/useLayoutMode';
import { ToolDock } from '@/components/layout/ToolDock';
import { ownsTouch } from '@/components/touch';
import { ZoomBadge } from '@/components/ZoomBadge';
import { Workspace } from '@/components/layout/Workspace';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SpecBar } from '@/components/SpecBar';
import { Button, Chip } from '@/components/ui';
import type { SizeGroup, SizePreset } from '@/constants/presets';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { MAX_OUTPUT_PIXELS } from '@/features/ai/upscale';
import { Ambience } from '@/features/background/Ambience';
import { borderPad, clearsCorners, photoRoom, photoSlack, shapeCloseUp, shapeOf } from '@/features/background/shape';
import { turnBox } from '@/features/editor/cropBox';
import { CropStage } from '@/features/editor/CropStage';
import { useArt } from '@/features/art/art';
import { GARLAND } from '@/features/art/artIds';
import { usePreviewCopy } from '@/features/editor/usePreviewCopy';
import { copyIsSharp } from '@/features/editor/previewPhoto';
import { slideAt, slideFit, slideOf } from '@/features/editor/slideView';
import { EditorCanvas, photoForBackdrop, placeLayers, type EditState, type Rotation } from '@/features/editor/EditorCanvas';
import { START_DOC, cropOf, editStateFromDoc, originalSizePatch, restoreDoc, startDocFor, type Doc } from '@/features/editor/doc';
import {
  EditorProvider,
  isResizeSub,
  useEditor,
  type EditorApi,
  type ExportStep,
  type ResizeSub,
  type UpscaleDone,
} from '@/features/editor/EditorContext';
import { FONT_SOURCES } from '@/features/editor/fonts';
import { clamp01, hitTest, moveLayer, type Layer, type TextLayer } from '@/features/editor/layers';
import { buildMatrix, type Adjustments } from '@/features/editor/looks';
import { effectFor } from '@/features/editor/effects';
import { canCopyImage, copyImage, saveAndShare, saveAndShareMany } from '@/features/editor/saveImage';
import { DEFAULT_QUALITY, EXPORT_FORMATS, type ExportFormat } from '@/features/editor/exportFormat';
import { ExportCanceled, ExportError, describeExportError } from '@/features/editor/exportErrors';
import { MAX_CUSTOM_KB, MIN_CUSTOM_KB, describeEstimate, describeExport, formatBytes } from '@/features/sizes/targetSize';
import { fitLayout, croppedSize, panFromDrag, pinchZoom } from '@/features/editor/fit';
import { useHistory } from '@/features/editor/useHistory';
import { isLocked, isToolId, type ToolId } from '@/features/editor/tools';
import { fileBytes } from '@/features/editor/fileSize';
import { useSizeEstimate } from '@/features/editor/useSizeEstimate';
import { FilterDrawer } from '@/features/editor/panels/FilterDrawer';
import { AiPanel } from '@/features/editor/panels/AiPanel';
import { BackgroundPanel } from '@/features/editor/panels/BackgroundPanel';
import { BorderPanel } from '@/features/editor/panels/BorderPanel';
import { CompressPanel } from '@/features/editor/panels/CompressPanel';
import { ExportPanel } from '@/features/editor/panels/ExportPanel';
import { FilterPanel } from '@/features/editor/panels/FilterPanel';
import { PlatformDrawer } from '@/features/editor/panels/PlatformDrawer';
import { ResizePanel } from '@/features/editor/panels/ResizePanel';
import { StickersPanel } from '@/features/editor/panels/StickersPanel';
import { TextPanel } from '@/features/editor/panels/TextPanel';
import { UpscalePanel } from '@/features/editor/panels/UpscalePanel';
import { flattenForFormat } from '@/features/export/encodeImage';
import { makeExportFiles } from '@/features/export/makeFiles';
import { renderEdit } from '@/features/export/render';
import { clearCurrentPhoto, currentEdits, readCurrentPhoto, setCurrentPhoto } from '@/features/current/currentPhoto';
import { useKept } from '@/features/current/useKept';
import { AiLoader } from '@/features/ai/AiLoader';
import { closestAspect, getAiUsage, runAiEdit, upscalePhoto, type AiOp, type AiUsage } from '@/features/ai';
import { greenScreenToPng } from '@/features/ai/cutout';
import { factorsFor, type UpscaleFactor } from '@/features/ai/upscale';
import { aiResultUri } from '@/features/ai/resultUri';
import { takePendingPhoto } from '@/features/import/pending';
import { usePhotoPicker } from '@/features/import/usePhotoPicker';
import { createProject, deleteProject, loadProject, saveProject } from '@/features/projects/store';
import { readDefaultFormat } from '@/features/settings/localData';
import { originalOutputSize } from '@/features/sizes/originalSize';
import { resolvePreset, sizeGroupFor } from '@/features/sizes/resolvePreset';
import { AccountError } from '@/lib/account';
import { track } from '@/lib/analytics';
import { reportError } from '@/lib/monitoring';
import { isOffline, offlineMessage } from '@/lib/network';
import { useSession } from '@/lib/session';

/** The AI's picture could not be turned into a cut-out. */
class CutoutError extends Error {}

/** Longest side of the photo sent to the AI. Keeps uploads small and fast. */
const AI_SEND_PX = 2048;

/** Autosave waits this long after the last change. */
const SAVE_DELAY_MS = 600;
/** Longest side of a project's preview thumbnail, in pixels. */
const THUMB_PX = 360;
/** Space kept clear around the preview inside the canvas area. A phone has none to spare: the photo is what matters. */
const STAGE_MARGIN = { phone: 4, desktop: 10 };
const SHAPE_MARGIN = { phone: 2, desktop: 6 };

/** The current time, read only inside event handlers (not while rendering). */
const nowMs = () => Date.now();

/** Remembers the export so the Projects screen can list it under Recent exports. */
function markExported(owner: string | null, projectId: string | null, doc: Doc) {
  if (owner && projectId) saveProject(owner, projectId, { doc, exportedAt: nowMs() }).catch(() => {});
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
  // A thumbnail is a JPG, which has no transparency, so a transparent background is shown on white.
  const img = await renderEdit({ image, width: w, height: h, state: flattenForFormat(state, 'jpg'), fonts });
  return `data:image/jpeg;base64,${img.encodeToBase64(ImageFormat.JPEG, 70)}`;
}

/**
 * The preview: the Skia canvas sized to fit the space it is given, with the photo and layer touch handling on top.
 * Lives in its own component because the workspace shell measures the space and hands it in.
 */
function Stage({ box, onTouching, slideNowRef }: { box: { w: number; h: number }; onTouching: (on: boolean) => void; slideNowRef: RefObject<number> }) {
  const { doc, edit, image, preview, preset, state, fonts, selected, setSelectedId, updateLayer, setTool, tool, hoverLookId } = useEditor();
  // A filter being pointed at is tried on the preview only; the saved edit and the export don't change.
  const shown = hoverLookId ? { ...state, matrix: buildMatrix(hoverLookId, doc.adj, doc.lookStrength), effect: effectFor(hoverLookId, doc.lookStrength, doc.adj) } : state;
  const { layers, slides } = doc;
  const fullW = preset.width * slides;

  // Fit the chosen output shape (all slides of a carousel) inside the space available for the preview.
  const ratio = fullW / preset.height;
  const shaped = shapeOf(doc.bgShape, doc.background) !== 'full';
  const margin = (shaped ? SHAPE_MARGIN : STAGE_MARGIN)[useLayoutMode()];
  const aw = Math.max(0, Math.floor(box.w - 2 * margin));
  const ah = Math.max(0, Math.floor(box.h - 2 * margin));
  const fitW = aw && ah ? Math.min(aw, ah * ratio) : 0;
  // Around a shaped background the canvas is empty, so the preview closes in on the shape. Text and stickers can
  // sit on that empty part, so with any of them the whole canvas stays in view.
  const bgShape = shapeOf(doc.bgShape, doc.background);
  const near = shapeCloseUp(layers.length || slides > 1 ? 'full' : bgShape, fitW, fitW / ratio, { w: aw, h: ah });
  // A carousel shows one slide at the size any other photo has. The others are a scroll to the side.
  const many = slides > 1;
  const one = slideFit(ratio / slides, { w: aw, h: ah }, box.w);
  const pw = many ? one.w * slides : fitW * near.scale;
  const ph = pw / ratio;

  // Layer boxes at preview size, for selecting and dragging on the preview.
  // In the order they're drawn: behind the photo first, so the last one hit is the one on top.
  const placed = [true, false].flatMap((behind) =>
    placeLayers(layers.filter((l) => !!l.behind === behind), fonts, pw, ph, pw / slides),
  );
  const selectedBox = placed.find((p) => p.layer.id === selected?.id)?.box ?? null;
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  // Moving the photo: one finger pans. In Resize & crop, two fingers pinch-zoom and the wheel zooms on the web.
  const cropped = image ? croppedSize(image.width(), image.height(), doc.rotation, state.crop) : null;
  const room = photoRoom(bgShape, pw, ph);
  const fitted = cropped
    ? fitLayout({
        ow: cropped.w,
        oh: cropped.h,
        width: room.w,
        height: room.h,
        pad: doc.frame === GARLAND.id ? 0 : borderPad(bgShape, Math.min(pw / slides, ph), doc.padding),
        fit: doc.fit,
        zoom: doc.zoom,
        panX: doc.panX,
        panY: doc.panY,
        slack: photoSlack(bgShape),
      })
    : null;
  const photoFit = fitted ? { ...fitted, dx: room.x + fitted.dx, dy: room.y + fitted.dy } : null;
  const drawn = image && fitted && copyIsSharp(image.width(), image.height(), fitted.s * PixelRatio.get()) ? preview : image;
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const [scrolled, setScrolled] = useState(0);
  const scrollX = Math.min(pw - one.w, Math.max(0, scrolled));
  const slide = many ? slideAt(scrollX, one.w, slides) : 0;
  const goToSlide = (to: number, animated = true) => {
    slideNowRef.current = Math.min(slides - 1, Math.max(0, to));
    strip.current?.scrollTo({ x: slideNowRef.current * one.w, animated });
    if (!animated) setScrolled(slideNowRef.current * one.w);
  };
  // A new number of slides opens on the one the middle of the photo is on; the ends can be empty.
  const photoSlide = photoFit ? slideOf((photoFit.dx + photoFit.dw / 2) / pw, slides) : 0;
  const shownSlides = useRef(0);
  const onStripSize = () => {
    if (shownSlides.current !== slides) {
      shownSlides.current = slides;
      slideNowRef.current = selected ? slideOf(selected.x, slides) : photoSlide;
    }
    goToSlide(slideNowRef.current, false);
  };
  // The window changed size: stay on the same slide, before the browser's own scrolling names another one.
  useLayoutEffect(() => {
    if (many && shownSlides.current === slides) goToSlide(slideNowRef.current, false);
    // Only a new size moves it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [one.w]);
  /** Dragging the strip sideways with a mouse, which a scrolling list doesn't do by itself. */
  const stripDrag = useRef<{ pageX: number; x: number } | null>(null);
  const photoDrag = useRef<{ x: number; y: number; panX: number; panY: number; dist: number; zoom: number } | null>(null);
  const overlayRef = useRef<ComponentRef<typeof View>>(null);
  const zoomNow = useRef(doc.zoom);
  useEffect(() => {
    zoomNow.current = doc.zoom;
  }, [doc.zoom]);
  // Only Resize & crop zooms the photo (owner's choice). The zoom set there still shows in every other tool.
  const zoomable = tool === 'resize';
  useEffect(() => {
    const el = overlayRef.current as unknown as HTMLElement | null;
    if (!zoomable || Platform.OS !== 'web' || !el?.addEventListener) return;
    const onWheel = (e: WheelEvent) => {
      // Sideways is for scrolling a carousel.
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) return;
      e.preventDefault();
      edit({ zoom: pinchZoom(zoomNow.current, 1, Math.exp(-e.deltaY / 400)) }, 'zoom');
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [edit, zoomable]);

  // The photo is narrower than a phone, so a pinch often starts just off its edge. Anywhere on the preview counts.
  // If the preview goes away mid-touch, the panel must not stay locked.
  useEffect(() => () => onTouching(false), [onTouching]);
  const edgePinch = useRef<{ dist: number; zoom: number } | null>(null);
  const spread = (t: readonly { pageX: number; pageY: number }[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);

  const endDrag = () => {
    drag.current = photoDrag.current = null;
    if (stripDrag.current) {
      stripDrag.current = null;
      goToSlide(slide);
    }
  };

  const onTop = (
    <>
      {Array.from({ length: slides - 1 }, (_, i) => (
        <View key={i} pointerEvents="none" style={[styles.slideLine, { left: ((i + 1) * pw) / slides }]} />
      ))}
      {/* Press a text or sticker to select it, then drag to move it. Elsewhere, drag moves the photo. */}
      <View
        ref={overlayRef}
        style={StyleSheet.absoluteFill}
        accessibilityHint={zoomable ? 'Drag to move the photo. Pinch or scroll to zoom.' : 'Drag to move the photo.'}
        onStartShouldSetResponder={(e) => {
          const { locationX: x, locationY: y } = e.nativeEvent;
          // A layer behind the photo can't be picked through it, unless it is already selected.
          const overPhoto =
            !!photoFit && x >= photoFit.dx && x <= photoFit.dx + photoFit.dw && y >= photoFit.dy && y <= photoFit.dy + photoFit.dh;
          const pickable = placed.filter((p) => !p.layer.behind || !overPhoto || p.layer.id === selected?.id);
          const i = hitTest(pickable.map((p) => p.box), x, y, 8);
          if (i === null) {
            if (!photoFit) return false;
            // A carousel scrolls when it is dragged, except in Resize & crop, where the photo is moved.
            if (many && !zoomable) {
              if (Platform.OS !== 'web') return false;
              stripDrag.current = { pageX: e.nativeEvent.pageX, x: scrollX };
              return true;
            }
            photoDrag.current = { x, y, panX: doc.panX, panY: doc.panY, dist: 0, zoom: doc.zoom };
            return true;
          }
          const l = pickable[i].layer;
          drag.current = { id: l.id, dx: l.x * pw - x, dy: l.y * ph - y };
          setSelectedId(l.id);
          setTool(l.kind === 'text' ? 'text' : 'stickers');
          return true;
        }}
        onResponderTerminationRequest={() => false}
        onResponderMove={(e) => {
          const { locationX: x, locationY: y, touches } = e.nativeEvent;
          if (stripDrag.current) {
            strip.current?.scrollTo({ x: stripDrag.current.x - (e.nativeEvent.pageX - stripDrag.current.pageX), animated: false });
            return;
          }
          const p = photoDrag.current;
          if (p && photoFit) {
            if (touches.length >= 2) {
              const dist = spread(touches);
              if (!p.dist) Object.assign(p, { dist, zoom: doc.zoom });
              else if (zoomable) edit({ zoom: pinchZoom(p.zoom, p.dist, dist) }, 'pinch');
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
        onResponderRelease={endDrag}
        onResponderTerminate={endDrag}
      />
      {selected && selectedBox && (tool === 'text' || tool === 'stickers') ? (
        <LayerButtons layers={layers} id={selected.id} box={selectedBox} width={pw} height={ph} onMove={(next) => edit({ layers: next }, `order-${Date.now()}`)} />
      ) : null}
    </>
  );

  return (
    <View
      style={[styles.stage, ownsTouch]}
      onTouchStart={() => onTouching(true)}
      onTouchEnd={(e) => onTouching(e.nativeEvent.touches.length > 0)}
      onTouchCancel={() => onTouching(false)}
      onStartShouldSetResponder={() => zoomable && image !== null}
      onResponderTerminationRequest={() => false}
      onResponderMove={(e) => {
        const { touches } = e.nativeEvent;
        if (touches.length < 2) edgePinch.current = null;
        else if (!edgePinch.current) edgePinch.current = { dist: spread(touches), zoom: doc.zoom };
        else edit({ zoom: pinchZoom(edgePinch.current.zoom, edgePinch.current.dist, spread(touches)) }, 'pinch');
      }}
      onResponderRelease={() => (edgePinch.current = null)}
      onResponderTerminate={() => (edgePinch.current = null)}>
      {many ? (
        <View style={{ width: box.w, height: ph }}>
          {/* The canvas stays put and draws the part in sight: a whole strip is wider than a graphics chip can draw. */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <EditorCanvas image={drawn} width={pw} height={ph} state={shown} fonts={fonts} selected={selectedBox} view={{ x: scrollX - one.inset, width: box.w }} />
          </View>
          <ScrollView
            ref={strip}
            horizontal
            accessibilityLabel={`Carousel, ${slides} slides`}
            snapToInterval={one.w}
            decelerationRate="fast"
            scrollEnabled={!zoomable || Platform.OS === 'web'}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingHorizontal: one.inset }}
            onContentSizeChange={onStripSize}
            onScroll={(e) => {
              const x = e.nativeEvent.contentOffset.x;
              setScrolled(x);
              slideNowRef.current = slideAt(x, one.w, slides);
            }}>
            <View style={{ width: pw, height: ph }}>{onTop}</View>
          </ScrollView>
          <View pointerEvents="box-none" style={styles.slideNav}>
            <IconButton big icon="back" label="Previous slide" disabled={slide === 0} onPress={() => goToSlide(slide - 1)} />
            <View style={styles.slideTurn}>
              <IconButton big icon="back" label="Next slide" disabled={slide === slides - 1} onPress={() => goToSlide(slide + 1)} />
            </View>
          </View>
          <View pointerEvents="none" style={styles.slideCount}>
            <Text style={styles.slideCountText} accessibilityLiveRegion="polite">{`Slide ${slide + 1} of ${slides}`}</Text>
          </View>
        </View>
      ) : (
        <View style={[styles.frame, { width: pw, height: ph }, bgShape !== 'full' && styles.clear, { transform: [{ translateX: near.x }, { translateY: near.y }] }]}>
          <EditorCanvas image={drawn} width={pw} height={ph} state={shown} fonts={fonts} selected={selectedBox} />
          {onTop}
        </View>
      )}
    </View>
  );
}

const LAYER_BUTTONS_W = 124;
const LAYER_BUTTONS_H = 58;

/** Move backward and forward, just under the selected text or sticker (above it when there's no room). */
function LayerButtons({
  layers,
  id,
  box,
  width,
  height,
  onMove,
}: {
  layers: Layer[];
  id: string;
  box: { cx: number; cy: number; w: number; h: number; rotation: number };
  width: number;
  height: number;
  onMove: (layers: Layer[]) => void;
}) {
  const a = (box.rotation * Math.PI) / 180;
  const half = (Math.abs(box.w * Math.sin(a)) + Math.abs(box.h * Math.cos(a))) / 2;
  const under = box.cy + half + 10;
  const top = under + LAYER_BUTTONS_H <= height ? under : box.cy - half - 10 - LAYER_BUTTONS_H;
  const backward = moveLayer(layers, id, 'backward');
  const forward = moveLayer(layers, id, 'forward');
  const behind = layers.find((l) => l.id === id)?.behind;
  return (
    <View
      style={[
        styles.layerButtons,
        {
          left: Math.max(0, Math.min(width - LAYER_BUTTONS_W, box.cx - LAYER_BUTTONS_W / 2)),
          top: Math.max(0, Math.min(height - LAYER_BUTTONS_H, top)),
        },
      ]}>
      <IconButton big icon="moveBackward" label="Move backward" tone="ghost" disabled={backward === layers} onPress={() => onMove(backward)} />
      <IconButton big icon="moveForward" label="Move forward" tone="ghost" disabled={forward === layers} onPress={() => onMove(forward)} />
      {behind ? <Text style={styles.behindTag}>Behind photo</Text> : null}
    </View>
  );
}

export default function Editor() {
  const router = useRouter();
  const params = useLocalSearchParams<{ project?: string; tool?: string; sub?: string; notice?: string }>();
  const { user, isPaid, tier } = useSession();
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
    // A photo that can't be opened is never the current one.
    if (owner && failed !== null && failed !== back.projectId) clearCurrentPhoto(owner, failed);
    if (back.source === null) opening.current = true;
    setProjectId(back.projectId);
    setSource(back.source);
    // With nothing on screen to go back to, the current photo from before this visit is opened again.
    const previous = back.source === null ? readCurrentPhoto(owner) : null;
    router.setParams({ project: previous ?? back.projectId ?? undefined });
    const kept = failed !== null && failed !== back.projectId && !discard;
    const message = `This photo couldn’t be opened. It may be too large or damaged.${kept ? ' It stays in My images.' : ''}${
      back.source === null && !previous ? '' : ' Your last photo is back on screen.'
    }`;
    if (previous) pendingNotice.current = message;
    setStatus(message);
  });
  // The image that was showing when a new photo was chosen. Until a different one
  // has loaded, autosave waits, so a new project never gets the old photo's thumbnail.
  const [staleImage, setStaleImage] = useState<SkImage | null>(null);
  const preview = usePreviewCopy(image);
  const imageReady = image !== null && image !== staleImage;
  useEffect(() => {
    if (imageReady) lastGood.current = { source, projectId };
  }, [imageReady, source, projectId]);

  // Which tool is open, and Size or Crop inside Resize. They follow the address (the rail changes it) and
  // the dock changes both, so a reload or a shared link opens the same tool.
  // On Free a paid tool never opens, even from a typed address.
  const paramTool = isToolId(params.tool) && !isLocked(params.tool, isPaid) ? params.tool : null;
  const paramSub = isResizeSub(params.sub) ? params.sub : null;
  const [openTool, setToolState] = useState<ToolId>(paramTool ?? 'resize');
  // Export is a tool on phones only: a computer has its button in view.
  const tool = isLocked(openTool, isPaid) || (openTool === 'export' && mode !== 'phone') ? 'resize' : openTool;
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

  useEffect(() => {
    if (params.notice) router.setParams({ notice: undefined });
  }, [params.notice, router]);

  const history = useHistory<Doc>(START_DOC);
  const doc = history.value;
  const artTick = useArt(doc);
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
  /** While exporting: making the file (can be canceled) or saving it (can't). */
  const [exportStep, setExportStep] = useState<ExportStep | null>(null);
  const cancelRequested = useRef(false);
  /** When the current photo opened, to measure the time to a first export. */
  const photoOpenedAt = useRef(nowMs());
  /** Result of Check file size. Only shown while nothing it depends on has changed (see exportSig). */
  const [sizeCheckResult, setSizeCheckResult] = useState<{ key: string; text: string } | null>(null);
  /** Which tab of the size picker is open, and an optional file-size limit for the export. */
  const [sizeGroup, setSizeGroup] = useKept<SizeGroup>('editor.sizeGroup', 'Popular');
  const [platformChosen, setPlatformChosen] = useKept('editor.platformChosen', false);
  const [platformsOpen, setPlatformsOpen] = useState(false);
  const closePlatforms = useCallback(() => setPlatformsOpen(false), []);
  // The drawer belongs to the Size panel, so leaving that panel shuts it.
  if (platformsOpen && (tool !== 'resize' || sub !== 'size')) setPlatformsOpen(false);
  const [maxKB, setMaxKB] = useKept<number | null>('editor.maxKB', null);
  /** Export format, the JPG/WebP quality ceiling (percent), and a typed file-size limit in KB. */
  const [format, setFormat] = useKept<ExportFormat>('editor.format', readDefaultFormat);
  const [quality, setQuality] = useKept<number>('editor.quality', DEFAULT_QUALITY);
  const [customOn, setCustomOn] = useKept('editor.customOn', false);
  const [customText, setCustomText] = useKept('editor.customText', '');
  const [aiOp, setAiOp] = useKept<AiOp>('editor.aiOp', 'expand');
  const [aiText, setAiText] = useKept('editor.aiText', '');
  const [aiBusy, setAiBusy] = useState(false);
  /** The word in the ring. Kept here, because the person can open another tool while the AI works. */
  const [aiWord, setAiWord] = useState('Generating');
  /** Fingers are on the preview, so the panel below it must not scroll under a second finger. */
  const [touchingPhoto, setTouchingPhoto] = useState(false);
  /** The photo the last AI edit opened, so the loader stays up until that picture is on screen. */
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [upscaleFactor, setUpscaleFactor] = useState<UpscaleFactor>('x2');
  const [aiUsage, setAiUsage] = useState<AiUsage | null>(null);
  const [hoverLookId, setHoverLookId] = useState<string | null>(null);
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

  const matrix = useMemo(() => buildMatrix(doc.look, adj, doc.lookStrength), [doc.look, adj, doc.lookStrength]);
  // The photo's own output size, for the Original size choice. Not known until the photo is decoded.
  // Match size has no shape to follow here, so it crops nothing.
  const original = image ? originalOutputSize(image.width(), image.height(), doc.rotation, cropOf(doc), MAX_OUTPUT_PIXELS) : null;
  const preset: SizePreset = resolvePreset(doc, original);
  const slides = doc.slides;
  const fullW = preset.width * slides;
  // Match size crops the photo to the shape of the output, all slides together.
  const state = { ...editStateFromDoc(doc, matrix, doc.presetId === 'original' ? null : fullW / preset.height), artTick };
  const label = slides > 1 ? `${preset.short} · ${slides} slides` : preset.short;

  // ---- File size: measured on the real encode while Compress is open ----
  const estimate = useSizeEstimate({ image, state, fonts, preset, slides, settings: { format, quality, maxKB }, enabled: tool === 'compress' || tool === 'export' });
  const exportSig = JSON.stringify([source, doc, format, quality, maxKB]);
  const lastExportBytes = lastExport && lastExport.sig === exportSig ? lastExport.bytes : null;
  const sizeCheck = sizeCheckResult && sizeCheckResult.key === exportSig ? sizeCheckResult.text : null;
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
  /** The carousel slide on screen, where something new belongs. */
  const slideNowRef = useRef(0);
  const addLayer = (made: Layer) => {
    const layer = slides > 1 ? { ...made, x: (Math.min(slides - 1, slideNowRef.current) + 0.5) / slides } : made;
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
    // A box drawn by hand stays on the same part of the photo. Turned, it no longer has the shape it was named after.
    const box = doc.cropBox ? { cropBox: turnBox(doc.cropBox, delta), crop: doc.crop === '1:1' ? doc.crop : 'free' } : null;
    edit({ rotation: ((((doc.rotation + turn) % 360) + 360) % 360) as Rotation, ...box }, `rotate-${Date.now()}`);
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

  /** Lets the screen update, then stops the export if Cancel was pressed. Runs between the steps of an export. */
  const checkpoint = async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (cancelRequested.current) throw new ExportCanceled();
  };
  const cancelExport = () => {
    cancelRequested.current = true;
  };

  /**
   * Export: make the file or files at the preset's exact pixel size, then save and share them.
   * Check file size: make them and only report the size. Cancel stops either while the files are being made.
   */
  const runExport = async (mode: 'save' | 'check') => {
    if (!image || exporting) return;
    if (customOn && maxKB === null) {
      setStatus(`Enter a file-size limit in KB, from ${MIN_CUSTOM_KB} to ${MAX_CUSTOM_KB.toLocaleString('en-US')}, or pick another limit.`);
      return;
    }
    cancelRequested.current = false;
    setExporting(true);
    setExportStep('making');
    setStatus(null);
    const fmt = EXPORT_FORMATS[format];
    try {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
      const r = await makeExportFiles({ image, preset, slides, state, fonts, settings: { format, quality, maxKB }, stamp, checkpoint });
      const filled = r.whiteFilled
        ? ' The transparent background is filled with white because JPG can’t be transparent. Use PNG or WebP to keep it.'
        : '';
      if (mode === 'check') {
        const text = describeEstimate({
          width: preset.width,
          height: preset.height,
          slides,
          format: fmt.label,
          bytes: r.info.bytes,
          quality: r.info.quality,
          fullBytes: r.info.fullBytes,
          total: r.total,
          limitKB: maxKB,
          missed: r.missed !== null,
        });
        setSizeCheckResult({ key: exportSig, text: text + filled });
        return;
      }
      setExportStep('saving');
      let result;
      try {
        result = slides > 1 ? await saveAndShareMany(r.items, format) : await saveAndShare(r.items[0].base64, r.items[0].fileName, format);
      } catch (err) {
        throw new ExportError('save', err);
      }
      markExported(owner, projectId, doc);
      if (slides === 1) setLastExport({ sig: exportSig, bytes: r.info.bytes });
      track('export_done', { format, preset: preset.id, seconds_since_photo: (nowMs() - photoOpenedAt.current) / 1000 });
      const note = slides > 1 ? `${fmt.label}, ${formatBytes(r.total)} in all.` : `${fmt.label}, ${describeExport(r.info)}`;
      setStatus([r.missed, result.message, note].filter(Boolean).join(' ') + filled);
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
  const exportPhoto = () => runExport('save');
  const checkFileSize = () => runExport('check');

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
      makeThumb(preview ?? image, fullW, preset.height, state, fonts)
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

  // The photo on screen, once it has really opened, is the current one everywhere in the app.
  useEffect(() => {
    if (!owner || !imageReady) return;
    if (projectId) setCurrentPhoto(owner, projectId, doc);
    else clearCurrentPhoto(owner);
  }, [owner, projectId, doc, imageReady]);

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
          clearCurrentPhoto(owner, id);
          setStatus('That project couldn’t be found. It may have been deleted.');
          return;
        }
        // Edits made a moment ago may not be saved yet, so the ones in memory win.
        const latest = currentEdits(owner, p.meta.id);
        const restored = latest ?? restoreDoc(p.doc);
        lastSaved.current = !latest && p.meta.thumb ? JSON.stringify(restored) : null;
        setProjectId(p.meta.id);
        setStaleImage(image);
        setSource(p.imageUri);
        setSizeGroup(sizeGroupFor(restored.presetId));
        setStartDoc(startDocFor(paramTool ?? undefined, paramSub ?? undefined));
        reset(restored);
        setStatus(pendingNotice.current);
        pendingNotice.current = null;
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
  const openPhoto = async (uri: string): Promise<string> => {
    opening.current = true;
    flushSave();
    setStatus(null);
    photoOpenedAt.current = nowMs();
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
    } catch (err) {
      reportError(err, 'storage', { step: 'create-project' });
      setProjectId(null);
      setSource(uri);
      setStatus('This photo couldn’t be saved as a project, but you can still edit and export it.');
      return uri;
    }
  };

  // The editor stays mounted under Projects and Collage, so only the focused screen may take a pasted, dropped or shared photo.
  const focused = useRef(false);

  /** Opens a photo that arrived by drop, paste, share or file dialog, then shows its size warning if it has one. */
  const openImported = async (uri: string, warning: string | null) => {
    if (!focused.current) return;
    track('photo_open');
    await openPhoto(uri);
    if (warning) setStatus(warning);
  };
  // A photo made on another screen (the collage) opens here as a new project when the editor comes back into view.
  const openImportedRef = useRef(openImported);
  useEffect(() => {
    openImportedRef.current = openImported;
  });
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      const uri = takePendingPhoto();
      if (uri) void openImportedRef.current(uri, null);
      return () => {
        focused.current = false;
      };
    }, []),
  );
  // While the AI works its result is about to open, so another photo has to wait (it would be replaced).
  const openPicked = async (uri: string, warning: string | null) => {
    if (aiBusy) return setStatus('The AI is still working on this photo. Open another one when it’s done.');
    await openImported(uri, warning);
  };
  const picker = usePhotoPicker(openPicked, (message) => {
    if (focused.current) setStatus(message);
  });

  // The editor works on a saved project. Without one in the address (and no photo on its way in, such as one
  // the collage handed over above), the current photo opens; with none, Home is the place to start.
  // Declared after the effects that can open a photo.
  useEffect(() => {
    if (params.project || opening.current) return;
    const current = readCurrentPhoto(owner);
    if (current) router.setParams({ project: current });
    else router.replace('/home' as never);
  }, [owner, params.project, router]);

  // ---- AI tools ----

  const openPlans = () => router.push('/paywall');

  // The AI tools are paid and locked on Free, so there is no allowance to read there.
  useEffect(() => {
    if ((tool !== 'ai' && tool !== 'upscale') || !isPaid) return;
    getAiUsage()
      .then(setAiUsage)
      .catch(() => setAiUsage(null));
  }, [tool, isPaid]);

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
    if (!isPaid) return openPlans();
    if (isOffline()) {
      setStatus(offlineMessage('ai'));
      return;
    }
    const before = { source, w: photoW, h: photoH };
    setAiWord('Enlarging');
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
      setAiUsage((prev) => ({ used: result.used, limit: result.limit, concurrent: prev?.concurrent ?? 0 }));
      const afterSource = await openPhoto(await aiResultUri(result.image, result.mimeType));
      setAiResult(afterSource);
      // The enlarged photo is saved at its own size, so the output follows it.
      edit(
        { ...originalSizePatch(doc), rotation: 0, flipH: false, flipV: false, crop: 'original', cropBox: null, cropX: 0, cropY: 0, panX: 0, panY: 0 },
        'ai-reset',
      );
      setUpscaleRun({ beforeSource: before.source, beforeW: before.w, beforeH: before.h, afterSource });
      setCompareFor('upscale');
      setStatus('Done. Your original photo is still in My images.');
      track('ai_edit', { op: 'upscale', ok: true });
    } catch (err) {
      track('ai_edit', { op: 'upscale', ok: false });
      if (!(err instanceof AccountError)) reportError(err, 'ai', { op: 'upscale' });
      setStatus(err instanceof AccountError ? err.message : 'Enlarging didn’t work. Try again.');
    } finally {
      setAiBusy(false);
    }
  };

  /** Sends the photo to the AI. The result opens as a new project, so the original stays in My images. */
  const runAi = async () => {
    if (!isPaid) return openPlans();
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
    setAiWord('Generating');
    setAiBusy(true);
    setStatus(null);
    try {
      const k = Math.min(1, AI_SEND_PX / Math.max(image.width(), image.height()));
      const w = Math.max(1, Math.round(image.width() * k));
      const h = Math.max(1, Math.round(image.height() * k));
      const small = await drawImage(<SkiaImage image={image} x={0} y={0} width={w} height={h} fit="fill" />, {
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
        setAiResult(await openPhoto(await aiResultUri(png, 'image/png')));
        setFormat('png');
      } else {
        setAiResult(await openPhoto(await aiResultUri(result.image, result.mimeType)));
      }
      // The AI worked from the unrotated, uncropped photo, so the new one starts that way too.
      edit(
        {
          rotation: 0,
          flipH: false,
          flipV: false,
          crop: 'original',
          cropBox: null,
          cropX: 0,
          cropY: 0,
          panX: 0,
          panY: 0,
          ...(aiOp === 'cutout' ? { background: 'transparent' as const, shadow: false } : null),
        },
        'ai-reset',
      );
      setStatus('Done. Your original photo is still in My images.');
      track('ai_edit', { op: aiOp, ok: true });
    } catch (err) {
      track('ai_edit', { op: aiOp, ok: false });
      if (!(err instanceof AccountError)) reportError(err, 'ai', { op: aiOp });
      setStatus(
        err instanceof AccountError
          ? err.message
          : err instanceof CutoutError
            ? 'The background couldn’t be removed cleanly this time. Try a photo where the subject stands out more. The AI did its part, so this counts as one of your AI edits.'
            : 'The AI edit didn’t work. Try again.',
      );
    } finally {
      setAiBusy(false);
    }
  };

  const canCopy = slides === 1 && canCopyImage();
  const exportLabel = exporting ? (exportStep === 'saving' ? 'Saving…' : 'Exporting…') : slides > 1 ? `Export ${slides} slides` : 'Export';
  const exportHint =
    slides > 1
      ? `Saves ${slides} ${EXPORT_FORMATS[format].label} files, each ${preset.width} by ${preset.height}, in posting order`
      : `Saves a ${preset.width} by ${preset.height} ${EXPORT_FORMATS[format].label} and opens sharing`;

  const api: EditorApi = {
    doc,
    edit,
    image,
    preview,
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
    platformChosen,
    setPlatformChosen,
    choosePlatform: (g) => {
      setSizeGroup(g);
      setPlatformChosen(true);
    },
    openPlatforms: () => setPlatformsOpen(true),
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
    exportPhoto,
    copyPhoto: canCopy ? copyPhoto : null,
    exportLabel,
    exportHint,
    exporting,
    exportStep,
    cancelExport,
    checkFileSize,
    sizeCheck,
    isPaid,
    tier,
    openPlans,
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
    hoverLookId,
    setHoverLookId,
  };

  const goBack = () => {
    flushSave();
    if (router.canGoBack()) router.back();
    else router.replace('/home' as never);
  };

  const title = slides > 1 ? `${preset.name} · ${slides} slides` : preset.name;

  const specBar = (
    <View style={styles.specRow}>
      {image && tool === 'resize' && sub === 'size' ? <ZoomBadge zoom={doc.zoom} /> : null}
      <View style={styles.specText}>
        {/* A size is shown only when it was measured for these settings; a carousel's line is per slide, so it has none. */}
        <SpecBar
          width={preset.width}
          height={preset.height}
          format={format}
          quality={EXPORT_FORMATS[format].lossy ? quality : null}
          bytes={slides > 1 ? null : tool === 'compress' || tool === 'export' ? estimate.bytes : lastExportBytes}
          estimating={slides === 1 && (tool === 'compress' || tool === 'export') && estimate.estimating}
          slides={slides}
        />
      </View>
    </View>
  );
  const resetButton = (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel="Reset all edits"
      aria-disabled={atStart}
      disabled={atStart}
      hoverGlowRadius={Radius.pill}
      hitSlop={4}
      onPress={() => setConfirmReset(true)}
      style={[styles.resetBtn, atStart && styles.off]}>
      <Text style={styles.resetLink}>Reset</Text>
    </HoverPressable>
  );
  const resetNotice =
    confirmReset && !atStart ? (
      <View style={styles.resetConfirm} accessibilityLiveRegion="polite">
        <Text style={styles.resetText}>Reset every edit on this photo? You can undo it.</Text>
        <Chip big label="Reset" selected onPress={resetEdits} />
        <Chip big label="Keep" selected={false} action onPress={() => setConfirmReset(false)} />
      </View>
    ) : null;

  // Shown while the files are being made. Once they are being saved there is nothing left to stop.
  const cancelButton =
    exporting && exportStep === 'making' ? (
      <Button
        label="Cancel"
        variant="secondary"
        onPress={cancelExport}
        style={styles.secondary}
        accessibilityHint="Stops making the file. Nothing is saved."
      />
    ) : null;
  const exportButton = (
    <PrimaryButton label={exportLabel} disabled={!image || exporting} onPress={exportPhoto} accessibilityHint={exportHint} />
  );
  const photoButtons = (
    <>
      <Button label="Choose photo" variant="secondary" disabled={aiBusy} onPress={picker.choose} style={styles.secondary} />
      {picker.canCamera ? <Button label="Camera" variant="secondary" disabled={aiBusy} onPress={picker.camera} style={styles.secondary} /> : null}
    </>
  );
  // On a phone Export is a tool in the strip, not a button that is always there.
  const actions =
    mode === 'phone' ? (
      <View style={styles.actionRow}>{photoButtons}</View>
    ) : (
      <>
        <View style={styles.actionRow}>
          {photoButtons}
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
          {cancelButton}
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
    return (
      <View style={{ flex: 1, width: '100%' }}>
        <View style={{ flex: 1 }}>
          {tool === 'resize' && sub === 'crop' && image ? (
            <CropStage box={box} onTouching={setTouchingPhoto} />
          ) : (
            <Stage box={box} onTouching={setTouchingPhoto} slideNowRef={slideNowRef} />
          )}
        </View>
        {tool === 'filter' && <FilterDrawer />}
      </View>
    );
  };

  return (
    <EditorProvider value={api}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
        <Workspace
          title={title}
          onBack={goBack}
          onUndo={history.canUndo ? undo : null}
          headerRight={<IconButton icon="redo" label="Redo" caption="Redo" disabled={!history.canRedo} onPress={redo} />}
          renderCanvas={(box) => (
            <>
              {renderCanvas(box)}
              {aiBusy || (aiResult !== null && aiResult === source && !imageReady) ? <AiLoader box={box} text={aiWord} /> : null}
            </>
          )}
          renderAmbience={(box) =>
            image ? (
              <Ambience {...state} kind={state.background} current={photoForBackdrop(preview ?? image, state)} width={box.w} height={box.h} />
            ) : null
          }
          specBar={specBar}
          specAction={resetButton}
          notice={resetNotice}
          floating={image !== null && clearsCorners(shapeOf(doc.bgShape, doc.background)) && !layers.length && slides === 1}
          panelLocked={touchingPhoto}
          active={tool}
          dock={<ToolDock value={tool} onChange={setTool} />}
          panel={
            <>
              {tool === 'resize' && <ResizePanel />}
              {tool === 'export' && <ExportPanel />}
              {tool === 'compress' && <CompressPanel />}
              {tool === 'upscale' && <UpscalePanel />}
              {tool === 'ai' && <AiPanel />}
              {tool === 'background' && <BackgroundPanel />}
              {tool === 'border' && <BorderPanel />}
              {tool === 'filter' && <FilterPanel />}
              {tool === 'text' && <TextPanel />}
              {tool === 'stickers' && <StickersPanel />}
            </>
          }
          actions={actions}
          overlay={platformsOpen ? <PlatformDrawer onClosed={closePlatforms} /> : null}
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
  layerButtons: {
    position: 'absolute',
    width: LAYER_BUTTONS_W,
    height: LAYER_BUTTONS_H,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.panel,
    borderRadius: LAYER_BUTTONS_H / 2,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  behindTag: { position: 'absolute', top: LAYER_BUTTONS_H, color: Colors.cream, backgroundColor: Colors.panel, fontSize: 13, paddingHorizontal: 6, borderRadius: 4 },
  // Clipped, because a close-up of a shaped background is larger than the pane.
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  waiting: { color: Colors.muted, fontSize: 16, fontWeight: '600' },
  frame: { borderRadius: 4, overflow: 'hidden', backgroundColor: Colors.panel },
  /** Around a shaped background there is nothing, not even the frame. */
  clear: { borderRadius: 0, backgroundColor: 'transparent' },
  slideNav: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.xs },
  slideTurn: { transform: [{ rotate: '180deg' }] },
  slideCount: { position: 'absolute', top: Spacing.sm, alignSelf: 'center', backgroundColor: Colors.scrim, borderRadius: Radius.pill, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
  slideCountText: Type.button,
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
  resetBtn: { minHeight: 52, paddingHorizontal: Spacing.xl, borderRadius: Radius.pill, borderWidth: 1, borderColor: Colors.line, backgroundColor: Colors.raised, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  resetLink: Type.button,
  resetConfirm: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  resetText: { color: Colors.white, fontSize: 16, fontWeight: '700', flexShrink: 1 },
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
  dropText: { color: Colors.cream, fontSize: 22, fontWeight: '700' },
});
