import { Canvas, Path, Skia, type SkImage } from '@shopify/react-native-skia';
import { Image as PhotoImage } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pressedProps } from '@/components/a11y';
import { Icon } from '@/components/Icon';
import { HoverPressable } from '@/components/HoverPressable';
import { IconButton } from '@/components/IconButton';
import { useLayoutMode } from '@/components/layout/useLayoutMode';
import { Workspace } from '@/components/layout/Workspace';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SliderRow } from '@/components/SliderRow';
import { SpecBar } from '@/components/SpecBar';
import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { ownsTouch } from '@/components/touch';
import { ZoomBadge } from '@/components/ZoomBadge';
import { ALL_SIZES } from '@/constants/presets';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { useArt } from '@/features/art/art';
import { Ambience } from '@/features/background/Ambience';
import { BackgroundControls } from '@/features/background/BackgroundControls';
import { shapeOf } from '@/features/background/shape';
import { matteFor } from '@/features/background/spec';
import type { BackdropSettings, BackgroundKind } from '@/features/background/spec';
import { Checkerboard } from '@/features/editor/EditorCanvas';
import { needsWhiteFill } from '@/features/editor/exportFormat';
import { selectionGlow } from '@/components/gradient';
import {
  CollageScene,
  collageGeometry,
  renderCollage,
  type CellView,
  type CollageState,
} from '@/features/collage/CollageScene';
import { CurrentPhoto, type MadePhoto } from '@/features/collage/CurrentPhoto';
import { fillCells, wantsStart, type Start } from '@/features/collage/startPhoto';
import { clampOffset, moveCell, moveLayer, topCellAt } from '@/features/collage/cellMovement';
import { MAX_PHOTOS, MIN_PHOTOS, layoutName, layoutsFor, pickLayout, type Layout, type Rect } from '@/features/collage/layouts';
import { PHOTO_SHAPES, photoShapeBounds, photoShapePath, type PhotoShapeId } from '@/features/collage/photoShapes';
import { aiResultUri } from '@/features/ai/resultUri';
import { currentEdits, readCurrentPhoto } from '@/features/current/currentPhoto';
import { useKept } from '@/features/current/useKept';
import { useKeptHistory } from '@/features/current/useKeptHistory';
import { releaseUri } from '@/features/batch/releaseUri';
import { useDropPhotos } from '@/features/batch/useDropPhotos';
import { DEFAULT_QUALITY, EXPORT_FORMATS, FORMAT_ORDER, MIN_QUALITY, type ExportFormat } from '@/features/editor/exportFormat';
import { fitLayout, panFromDrag } from '@/features/editor/fit';
import { saveAndShare } from '@/features/editor/saveImage';
import { encodeImage } from '@/features/export/encodeImage';
import { skiaEncoder } from '@/features/export/render';
import { capPhotos, checkSize } from '@/features/import/limits';
import { setPendingPhoto } from '@/features/import/pending';
import { pickPhotos, type PickedPhoto } from '@/features/import/pickPhotos';
import { SizePicker } from '@/features/sizes/SizePicker';
import { describeExport } from '@/features/sizes/targetSize';
import { reportError } from '@/lib/monitoring';
import { useSession } from '@/lib/session';

const SHAPES = [
  { id: '1:1', width: 1080, height: 1080 },
  { id: '4:5', width: 1080, height: 1350 },
  { id: '9:16', width: 1080, height: 1920 },
  { id: '16:9', width: 1920, height: 1080 },
] as const;

/** Preset background colors: white first, then the brand colors. */
const BACKGROUNDS = ['#FFFFFF', Colors.ink, Colors.panel, Colors.cream, Colors.ember, Colors.rust, Colors.glow];

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
const PREVIEW_PAD = { phone: 6, desktop: 16 };

type Slot = CellView & { id: string; uri: string; name: string; image: SkImage | null };

/** Opens a picked photo with Skia. A photo that can't be opened comes back as a message instead. */
async function decode(p: PickedPhoto): Promise<{ image: SkImage | null; error: string | null }> {
  const failed = `${p.name} couldn’t be opened. It may be damaged or not a supported photo.`;
  if (p.skipped) return { image: null, error: p.skipped };
  try {
    const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(p.uri));
    if (!image) return { image: null, error: failed };
    const check = checkSize(image.width(), image.height());
    if (check.level === 'reject') {
      image.dispose();
      return { image: null, error: check.message };
    }
    return { image, error: null };
  } catch {
    return { image: null, error: failed };
  }
}

/**
 * Skia may still be drawing the last frame that used an image, so free it a moment after it leaves the screen.
 * While an export is drawing the photos it waits, since freeing one mid-draw would crash the export.
 */
function disposeLater(images: (SkImage | null)[], exporting: { current: boolean }) {
  const tick = () => (exporting.current ? setTimeout(tick, 500) : images.forEach((i) => i?.dispose()));
  setTimeout(tick, 500);
}

const cellFit = (s: Slot, r: Rect, shape: PhotoShapeId) => {
  const bounds = photoShapeBounds(shape, r);
  return fitLayout({
    ow: s.image?.width() ?? 1,
    oh: s.image?.height() ?? 1,
    width: bounds.w,
    height: bounds.h,
    pad: 0,
    fit: 'contain',
    zoom: s.zoom,
    panX: s.panX,
    panY: s.panY,
  });
};

/** `hold` waits to see whether the finger stays still; `move` carries the picture; `pan` slides it inside its frame. */
/** The part of a cell its picture covers, so the outline, the buttons and a touch follow what can be seen. */
function pictureRect(s: Slot, r: Rect, shape: PhotoShapeId): Rect {
  if (!s.image) return r;
  const b = photoShapeBounds(shape, r);
  const fit = cellFit(s, r, shape);
  const x = Math.max(b.x, b.x + fit.dx);
  const y = Math.max(b.y, b.y + fit.dy);
  return {
    x,
    y,
    w: Math.max(0, Math.min(b.x + b.w, b.x + fit.dx + s.image.width() * fit.s) - x),
    h: Math.max(0, Math.min(b.y + b.h, b.y + fit.dy + s.image.height() * fit.s) - y),
  };
}

type Drag = {
  id: string;
  mode: 'hold' | 'pan' | 'move';
  x: number;
  y: number;
  panX: number;
  panY: number;
  offX: number;
  offY: number;
  dist: number;
  zoom: number;
  step: string;
};

/** How long a still press takes to pick a picture up, and how far a finger may drift while it does. */
const HOLD_MS = 350;
const HOLD_SLOP = 8;
const LAYER_BUTTONS_W = 124;
const LAYER_BUTTONS_H = 58;

/**
 * The collage at the chosen canvas size, fitted into the box. Drag to move a photo inside its cell;
 * choose a target cell in the Photos controls to swap photo positions.
 */
function CollagePreview({
  box,
  shape,
  slots,
  state,
  selectedId,
  onSelect,
  onView,
  onFill,
  onLayer,
}: {
  box: { w: number; h: number };
  shape: { width: number; height: number };
  slots: Slot[];
  state: CollageState;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onView: (id: string, patch: Partial<CellView>, step?: string) => void;
  onFill: (id: string) => void;
  onLayer: (id: string, step: 1 | -1) => void;
}) {
  const pad = PREVIEW_PAD[useLayoutMode()];
  const scale = Math.min((box.w - 2 * pad) / shape.width, (box.h - 2 * pad) / shape.height);
  const pw = Math.floor(shape.width * scale);
  const ph = Math.floor(shape.height * scale);
  const frameRef = useRef<ComponentRef<typeof View>>(null);
  const drag = useRef<Drag | null>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lifted, setLifted] = useState<string | null>(null);
  const stopHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const endDrag = () => {
    stopHold();
    drag.current = null;
    setLifted(null);
  };
  useEffect(() => () => void (holdTimer.current && clearTimeout(holdTimer.current)), []);
  const images = slots.map((s) => s.image);
  const { rects, radius, order } = collageGeometry(slots.length, pw, ph, state);
  // The layout's own cells, which a moved picture's offset is measured from.
  const home = collageGeometry(slots.length, pw, ph, { ...state, cells: [] }).rects;

  const shown = slots.map((s, i) => pictureRect(s, rects[i], state.photoShape));

  // The wheel listener is added once, so it reads the newest slots and rects from here.
  const latest = useRef({ slots, shown, order, onSelect, onView });
  useEffect(() => {
    latest.current = { slots, shown, order, onSelect, onView };
  });
  useEffect(() => {
    const el = frameRef.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !el?.addEventListener) return;
    const onWheel = (e: WheelEvent) => {
      const { slots: s, shown: r, order: o, onSelect: select, onView: view } = latest.current;
      const bounds = el.getBoundingClientRect();
      const i = topCellAt(r, o, e.clientX - bounds.left, e.clientY - bounds.top);
      if (i < 0 || !s[i].image) return;
      e.preventDefault();
      select(s[i].id);
      view(s[i].id, { zoom: clampZoom(s[i].zoom * Math.exp(-e.deltaY / 400)) });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  if (pw <= 0 || ph <= 0) return null;
  const selected = slots.findIndex((s) => s.id === selectedId);
  const sel = selected >= 0 ? shown[selected] : null;
  const selRadius = sel ? Math.min(radius, sel.w / 2, sel.h / 2) : 0;
  const selectedPath = sel ? Skia.Path.MakeFromSVGString(photoShapePath(state.photoShape, state.photoShape === 'rectangle' ? sel : rects[selected], selRadius)) : null;
  if (sel && !selectedPath) throw new Error(`Could not create ${state.photoShape} collage selection outline`);

  return (
    <View style={[styles.stage, ownsTouch]}>
      <View ref={frameRef} style={{ width: pw, height: ph }}>
        <Canvas style={{ width: pw, height: ph }}>
          {state.backdrop?.kind === 'transparent' ? <Checkerboard width={pw} height={ph} /> : null}
          <CollageScene images={images} width={pw} height={ph} state={state} />
          {selectedPath ? (
            <>
              <Path path={selectedPath} color={Colors.ink} style="stroke" strokeWidth={lifted ? 8 : 5} />
              <Path path={selectedPath} color={Colors.chipOn} style="stroke" strokeWidth={lifted ? 5 : 2.5} />
            </>
          ) : null}
        </Canvas>
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityLabel="Collage preview"
          accessibilityHint="Drag a photo to pan it inside its frame. Press and hold, then drag, to move it on the canvas. Pinch or scroll to zoom."
          onStartShouldSetResponder={(e) => {
            const { locationX: x, locationY: y } = e.nativeEvent;
            const s = slots[topCellAt(shown, order, x, y)];
            if (!s?.image) return false;
            onSelect(s.id);
            stopHold();
            const step = `drag-${s.id}-${Date.now()}`;
            drag.current = { id: s.id, mode: 'hold', x, y, panX: s.panX, panY: s.panY, offX: s.x ?? 0, offY: s.y ?? 0, dist: 0, zoom: s.zoom, step };
            holdTimer.current = setTimeout(() => {
              if (drag.current?.step !== step || drag.current.mode !== 'hold') return;
              drag.current.mode = 'move';
              setLifted(s.id);
            }, HOLD_MS);
            return true;
          }}
          onResponderTerminationRequest={() => false}
          onResponderMove={(e) => {
            const p = drag.current;
            const i = p ? slots.findIndex((s) => s.id === p.id) : -1;
            if (!p || i < 0) return;
            const { locationX: x, locationY: y, touches } = e.nativeEvent;
            if (touches.length >= 2) {
              stopHold();
              setLifted(null);
              p.mode = 'pan';
              const dist = Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
              if (!p.dist) Object.assign(p, { dist, zoom: slots[i].zoom });
              else onView(p.id, { zoom: clampZoom(p.zoom * (dist / p.dist)) });
            } else if (p.dist) {
              // One finger lifted after a pinch: carry on panning from where it is now.
              Object.assign(p, { dist: 0, x, y, panX: slots[i].panX, panY: slots[i].panY });
            } else if (p.mode === 'move') {
              onView(p.id, clampOffset(home[i], p.offX + (x - p.x) / pw, p.offY + (y - p.y) / ph, pw, ph), p.step);
            } else {
              if (p.mode === 'hold') {
                if (Math.hypot(x - p.x, y - p.y) < HOLD_SLOP) return;
                stopHold();
                p.mode = 'pan';
              }
              const fit = cellFit(slots[i], rects[i], state.photoShape);
              onView(p.id, { panX: panFromDrag(p.panX, x - p.x, fit.overflowX), panY: panFromDrag(p.panY, y - p.y, fit.overflowY) });
            }
          }}
          onResponderRelease={endDrag}
          onResponderTerminate={endDrag}
        />
        {sel && slots[selected].image && !lifted ? (
          <View
            style={[
              styles.layerButtons,
              {
                left: Math.max(0, Math.min(pw - LAYER_BUTTONS_W, sel.x + sel.w / 2 - LAYER_BUTTONS_W / 2)),
                top: Math.max(0, sel.y + sel.h + 4 + LAYER_BUTTONS_H <= ph ? sel.y + sel.h + 4 : Math.min(ph, sel.y + sel.h) - LAYER_BUTTONS_H - 4),
              },
            ]}>
            <IconButton big icon="moveBackward" label="Move backward" tone="ghost" disabled={order[0] === selected} onPress={() => onLayer(slots[selected].id, -1)} />
            <IconButton big icon="moveForward" label="Move forward" tone="ghost" disabled={order[order.length - 1] === selected} onPress={() => onLayer(slots[selected].id, 1)} />
          </View>
        ) : null}
        {slots.map((s, i) =>
          s.image ? null : (
            <HoverPressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`Add photos, starting with cell ${i + 1}`}
              hoverGlowRadius={Math.min(radius, rects[i].w / 2, rects[i].h / 2)}
              onPress={() => {
                onSelect(s.id);
                onFill(s.id);
              }}
              style={[
                styles.emptyCell,
                { left: rects[i].x, top: rects[i].y, width: rects[i].w, height: rects[i].h, borderRadius: Math.min(radius, rects[i].w / 2, rects[i].h / 2) },
              ]}>
              <View style={styles.addPill}>
                <Icon name="upload" size={22} />
                <Text style={styles.addPillText}>Add photos</Text>
              </View>
            </HoverPressable>
          ),
        )}
      </View>
    </View>
  );
}

/** A layout drawn as plain boxes. Many Skia canvases at once can exhaust a browser's graphics contexts. */
function LayoutThumb({ layout, selected, onPress }: { layout: Layout; selected: boolean; onPress: () => void }) {
  const inner = THUMB - 12;
  return (
    <HoverPressable
      accessibilityRole="button"
      accessibilityLabel={`Layout: ${layoutName(layout)}`}
      hoverGlowRadius={!selected ? Radius.md : undefined}
      {...pressedProps(selected)}
      onPress={onPress}
      style={[styles.layoutThumb, selected && styles.tileOn]}>
      {layout.cells.map((c, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: 6 + c.x * inner + 1,
            top: 6 + c.y * inner + 1,
            width: Math.max(1, c.w * inner - 2),
            height: Math.max(1, c.h * inner - 2),
            borderRadius: 2,
            backgroundColor: selected ? Colors.cream : Colors.muted,
          }}
        />
      ))}
    </HoverPressable>
  );
}

const THUMB = 56;

// Cell numbers carry on across visits, because the cells do.
const ids = { next: 0 };

type CollageEdits = {
  slots: Slot[];
  layoutId: string | null;
  gap: number;
  margin: number;
  radius: number;
  photoShape: PhotoShapeId;
  background: string;
  backdrop: BackdropSettings & { kind: BackgroundKind };
  shapeId: string;
  format: ExportFormat;
  quality: number;
};

const START_EDITS: CollageEdits = {
  slots: [],
  layoutId: null,
  gap: 12,
  margin: 12,
  radius: 16,
  photoShape: 'rectangle',
  background: BACKGROUNDS[0],
  backdrop: { kind: 'color' },
  shapeId: SHAPES[0].id,
  format: 'jpg',
  quality: DEFAULT_QUALITY,
};

const heldBy = (d: CollageEdits) => d.slots.flatMap((s) => (s.image ? [s.uri, s.image] : [s.uri]));

const opaqueFor = (state: CollageState, format: ExportFormat): CollageState => {
  if (state.backdrop && needsWhiteFill(state.backdrop.kind, format))
    return { ...state, background: '#FFFFFF', backdrop: { ...state.backdrop, kind: 'color', bgBlur: 0 } };
  // Outside a background shape is see-through too.
  const shaped = shapeOf(state.backdrop?.bgShape) !== 'full';
  return shaped && needsWhiteFill('transparent', format) ? { ...state, matte: matteFor(state.backdrop?.kind ?? 'color', state.background) } : state;
};

export default function Collage() {
  const router = useRouter();
  const [selectedId, setSelectedId] = useKept<string | null>('collage.selected', null);
  const [moreSizes, setMoreSizes] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const alive = useRef(true);
  const exportingRef = useRef(false);
  const slotsRef = useRef<Slot[]>([]);
  // Everything Undo covers. A photo is let go of only when no step can bring it back.
  const history = useKeptHistory<CollageEdits, string | SkImage>('collage.history', START_EDITS, heldBy, (held) =>
    typeof held === 'string' ? releaseUri(held) : disposeLater([held], exportingRef),
  );
  const { slots, layoutId, gap, margin, radius, photoShape, background, backdrop, shapeId, format, quality } = history.value;
  const artTick = useArt({ bgPhoto: history.value.backdrop.bgPhoto });
  const set = <K extends keyof CollageEdits>(key: K, value: CollageEdits[K]) =>
    history.change(() => ({ [key]: value }) as Partial<CollageEdits>, key);
  // A new layout puts every picture back in its cell.
  const setLayoutId = (v: string) =>
    history.change((d) => (d.layoutId === v ? {} : { layoutId: v, slots: d.slots.map((s) => ({ ...s, x: 0, y: 0 })) }), 'layoutId');
  const setGap = (v: number) => set('gap', v);
  const setMargin = (v: number) => set('margin', v);
  const setRadius = (v: number) => set('radius', v);
  const setPhotoShape = (v: PhotoShapeId) => set('photoShape', v);
  const setShapeId = (v: string) => set('shapeId', v);
  const setFormat = (v: ExportFormat) => set('format', v);
  const setQuality = (v: number) => set('quality', v);
  const setSlots = (next: (cur: Slot[]) => Slot[], step: string) => history.change((d) => ({ slots: next(d.slots) }), step);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  useEffect(() => {
    alive.current = true;
    // The photos are not released on leaving: they are still there on coming back.
    return () => {
      alive.current = false;
    };
  }, []);

  // The photo being worked on, with its edits, starts the collage; the person then adds the others.
  const { user } = useSession();
  const owner = user?.id ?? null;
  const [started, setStarted] = useKept<Start | null>('collage.start', null);
  const [starting, setStarting] = useState<{ id: string; key: string } | null>(null);
  const startedRef = useRef(started);
  useEffect(() => {
    startedRef.current = started;
  }, [started]);
  useFocusEffect(
    useCallback(() => {
      const id = readCurrentPhoto(owner);
      if (!owner || !id) return;
      const key = `${id} ${JSON.stringify(currentEdits(owner, id))}`;
      if (wantsStart(slotsRef.current, startedRef.current, key)) setStarting({ id, key });
      return () => setStarting(null);
    }, [owner]),
  );
  const onStart = (made: MadePhoto | null) => {
    setStarting(null);
    if (!made || !starting) return;
    // Photos dropped in the meantime are the person's own choice.
    if (!wantsStart(slotsRef.current, startedRef.current, starting.key)) return discard([{ photo: { uri: made.uri }, image: made.image }]);
    const cell = slotFrom({ uri: made.uri, name: 'Your photo' }, made.image);
    history.amend((d) => {
      const empty = d.slots.filter((s) => !s.image);
      return { slots: [cell, ...(empty.length ? empty : [slotFrom({ uri: '', name: '' }, null)])] };
    });
    setStarted({ key: starting.key, cell: cell.id });
  };

  const count = slots.length;
  const hasCollage = count >= MIN_PHOTOS;
  const quickShape = SHAPES.some((s) => s.id === shapeId);
  const shape = SHAPES.find((s) => s.id === shapeId) ?? ALL_SIZES.find((p) => p.id === shapeId) ?? SHAPES[0];
  const layout = pickLayout(layoutId, count);
  const selected = slots.find((s) => s.id === selectedId) ?? null;
  // The Zoom slider is always there once there is a photo: the selected one, or else the first.
  const zoomSlot = selected?.image ? selected : (slots.find((s) => s.image) ?? null);
  const emptyCells = slots.filter((s) => !s.image).length;
  const filled = count - emptyCells;
  /** Only the photo it started with is in: the next step is choosing the others. */
  const needsPhotos = hasCollage && filled < MIN_PHOTOS;
  const opening = busy || starting !== null;
  const canExport = hasCollage && emptyCells === 0 && !busy && !exporting;
  const backdropCell = Math.max(0, slots.findIndex((s) => s.id === zoomSlot?.id));
  const state: CollageState = {
    layoutId: layout.id,
    gap,
    margin,
    radius,
    photoShape,
    background,
    backdrop: { ...backdrop, artTick, current: backdropCell },
    cells: slots.map(({ zoom, panX, panY, x, y, layer }) => ({ zoom, panX, panY, x, y, layer })),
  };

  const onView = (id: string, patch: Partial<CellView>, step = `view-${id}`) =>
    history.change((d) => {
      const at = d.slots.find((s) => s.id === id);
      if (!at || (Object.keys(patch) as (keyof CellView)[]).every((k) => at[k] === patch[k])) return {};
      return { slots: d.slots.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
    }, step);

  const slotFrom = (p: Pick<PickedPhoto, 'uri' | 'name'>, image: SkImage | null): Slot => ({
    id: `cell${ids.next++}`,
    uri: p.uri,
    name: p.name,
    image,
    zoom: 1,
    panX: 0,
    panY: 0,
  });

  /** Opens up to `max` of the given photos, one at a time so only one is decoding at once. The rest are left out. */
  const open = async (picked: PickedPhoto[], max: number) => {
    const { keep, dropped } = capPhotos(picked, max);
    picked.slice(keep.length).forEach((p) => releaseUri(p.uri));
    const made: { photo: PickedPhoto; image: SkImage | null; error: string | null }[] = [];
    if (keep.length) setStatus('Opening photos…');
    for (const photo of keep) made.push({ photo, ...(await decode(photo)) });
    return { made, dropped };
  };

  /** Adds photos from the picker, or the ones dropped on the page (`notOpened` is how many dropped files were never looked at). Empty cells are filled first, `first` before the others. */
  const addPhotos = async (drop?: { photos: PickedPhoto[]; notOpened: number }, first?: string) => {
    if (busy || filled >= MAX_PHOTOS) {
      drop?.photos.forEach((p) => releaseUri(p.uri));
      if (drop) setStatus(busy ? 'Wait for the photos that are opening.' : `A collage holds up to ${MAX_PHOTOS} photos.`);
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const room = MAX_PHOTOS - filled;
      const { made, dropped } = await open(drop ? drop.photos : await pickPhotos(room), room);
      const left = dropped + (drop?.notOpened ?? 0);
      if (!alive.current) return discard(made);
      if (!made.length) return;
      if (filled + made.length < MIN_PHOTOS) {
        discard(made);
        setStatus('Choose at least 2 photos to make a collage.');
        return;
      }
      const added = made.map((m) => slotFrom(m.photo, m.image));
      const join = (d: CollageEdits) => ({ slots: fillCells(d.slots, added, MAX_PHOTOS, first) });
      // The first photos are where editing starts, not an edit to undo.
      if (!count && !history.canUndo) history.amend(join);
      else history.change(join, `add-${added[0].id}`);
      const failed = made.filter((m) => m.error);
      const notes = [
        failed.length === 1 ? failed[0].error : failed.length > 1 ? `${failed.length} photos couldn’t be opened. Use Add photo on the empty cells to try others.` : null,
        left > 0 ? `A collage holds up to ${MAX_PHOTOS} photos, so ${left} ${left === 1 ? 'was' : 'were'} left out.` : null,
      ].filter(Boolean);
      setStatus(notes.length ? notes.join(' ') : null);
    } catch (err) {
      reportError(err, 'storage', { step: 'collage-pick' });
      setStatus('The photos couldn’t be opened. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const dragging = useDropPhotos(
    (photos, notOpened) => void addPhotos({ photos, notOpened }),
    () => MAX_PHOTOS - slotsRef.current.filter((s) => s.image).length,
  );

  /** Puts a new photo in one cell. A photo that can't be opened, or a cell removed meanwhile, leaves things as they were. */
  const replacePhoto = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const [m] = (await open(await pickPhotos(1), 1)).made;
      if (!m) return;
      const old = slotsRef.current.find((s) => s.id === id);
      if (!alive.current || !old || m.error || !m.image) {
        discard([m]);
        if (m.error) setStatus(m.error);
        return;
      }
      setSlots((cur) => cur.map((s) => (s.id === id ? { ...s, uri: m.photo.uri, name: m.photo.name, image: m.image, zoom: 1, panX: 0, panY: 0 } : s)), `replace-${m.photo.uri}`);
      setStatus(null);
    } catch (err) {
      reportError(err, 'storage', { step: 'collage-pick' });
      setStatus('The photo couldn’t be opened. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  /** Lets go of every photo, with `message` as the status afterwards. */
  const clear = (message: string | null) => {
    setSelectedId(null);
    setSlots(() => [], 'clear');
    setStatus(message);
  };

  const removePhoto = (id: string) => {
    const gone = slots.find((s) => s.id === id);
    if (!gone) return;
    if (!gone.image && count - 1 < MIN_PHOTOS) return setStatus('A collage needs at least 2 photos.');
    if (count - 1 < MIN_PHOTOS) return clear('A collage needs at least 2 photos. Choose photos to start again.');
    setSelectedId(null);
    // The layout follows the new count by itself: `pickLayout` falls back to the first one that fits.
    setSlots((cur) => cur.filter((s) => s.id !== id), `remove-${id}`);
    setStatus(null);
  };

  /** Render at the chosen shape's exact pixel size, then save and share it. */
  const exportCollage = async () => {
    if (!canExport) return;
    exportingRef.current = true;
    setExporting(true);
    setStatus(null);
    let full: SkImage | null = null;
    try {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
      const fmt = EXPORT_FORMATS[format];
      // A JPG can't be see-through, so a transparent background is white there.
      full = await renderCollage({ images: slots.map((s) => s.image), width: shape.width, height: shape.height, state: opaqueFor(state, format) });
      const { base64, info } = encodeImage(skiaEncoder(full), { format, quality, maxKB: null });
      const result = await saveAndShare(base64, `EZMorph-collage-${stamp}.${fmt.ext}`, format);
      setStatus(`${result.message} ${fmt.label}, ${describeExport(info)}`);
    } catch (err) {
      reportError(err, 'export', { stage: 'collage' });
      setStatus('The collage couldn’t be saved. Try a smaller size or another format.');
    } finally {
      full?.dispose();
      exportingRef.current = false;
      setExporting(false);
    }
  };

  /** Draws the collage as a JPG and hands it to the editor, which opens it as a new project. */
  const editFurther = async () => {
    if (!canExport) return;
    exportingRef.current = true;
    setExporting(true);
    setStatus(null);
    let full: SkImage | null = null;
    try {
      full = await renderCollage({ images: slots.map((s) => s.image), width: shape.width, height: shape.height, state: opaqueFor(state, 'jpg') });
      const { base64 } = encodeImage(skiaEncoder(full), { format: 'jpg', quality: 95, maxKB: null });
      setPendingPhoto(await aiResultUri(base64, 'image/jpeg'));
      router.dismissTo('/editor');
    } catch (err) {
      reportError(err, 'export', { stage: 'collage' });
      setStatus('The collage couldn’t be opened in the editor. Please try again.');
    } finally {
      full?.dispose();
      exportingRef.current = false;
      setExporting(false);
    }
  };

  const blocked = needsPhotos
    ? filled
      ? 'Your photo is in. Now choose the photos to go with it.'
      : 'Choose photos for the collage.'
    : hasCollage && emptyCells > 0
      ? emptyCells === 1
        ? 'Add a photo to the empty cell to export.'
        : `Add photos to the ${emptyCells} empty cells to export.`
      : null;

  const panel = hasCollage ? (
    <>
      <Label>Layout</Label>
      <View style={styles.wrap}>
        {layoutsFor(count).map((l) => (
          <LayoutThumb key={l.id} layout={l} selected={l.id === layout.id} onPress={() => l.id !== layout.id && setLayoutId(l.id)} />
        ))}
      </View>

      <Label style={styles.section}>Photos</Label>
      <View style={styles.wrap}>
        {slots.map((s, i) => (
          <HoverPressable
            key={s.id}
            accessibilityRole="button"
            accessibilityLabel={`Photo ${i + 1}${s.image ? '' : ', empty'}`}
            hoverGlowRadius={s.id !== selectedId ? Radius.md : undefined}
            {...pressedProps(s.id === selectedId)}
            onPress={() => setSelectedId(s.id)}
            style={[styles.photoThumb, s.id === selectedId && styles.photoThumbOn]}>
            {s.image ? <PhotoImage source={{ uri: s.uri }} style={styles.fill} contentFit="cover" accessibilityIgnoresInvertColors /> : <Icon name="upload" size={20} color={Colors.muted} />}
          </HoverPressable>
        ))}
        {filled < MAX_PHOTOS ? <Chip label="Add photos" selected={false} action onPress={() => addPhotos()} /> : null}
        <Chip label="Clear all" selected={false} action onPress={() => clear(null)} />
      </View>
      {zoomSlot ? (
        <SliderRow label="Zoom" value={Math.round(zoomSlot.zoom * 100)} min={ZOOM_MIN * 100} max={ZOOM_MAX * 100} unit="%" onChange={(v) => onView(zoomSlot.id, { zoom: clampZoom(v / 100) })} />
      ) : null}
      {selected ? (
        <>
          <ChipRow style={styles.section}>
            <Chip label={selected.image ? 'Replace photo' : 'Add photo'} selected={false} action onPress={() => replacePhoto(selected.id)} />
            <Chip label="Remove photo" selected={false} action onPress={() => removePhoto(selected.id)} />
          </ChipRow>
          {selected.image ? (
            <>
              <Label style={styles.section}>Move photo to cell</Label>
              <ChipRow>
                {slots.map((target, i) =>
                  target.id === selected.id ? null : (
                    <Chip
                      key={target.id}
                      label={`Cell ${i + 1}`}
                      sublabel={target.image ? 'Swap' : 'Empty'}
                      selected={false}
                      action
                      onPress={() => setSlots((cur) => moveCell(cur, selected.id, target.id).map((s) => (s.id === selected.id || s.id === target.id ? { ...s, x: 0, y: 0 } : s)), `move-${selected.id}-${target.id}-${Date.now()}`)}
                    />
                  ),
                )}
              </ChipRow>
              <Text style={styles.hint}>Photos swap with a filled cell; moving to an empty cell leaves the source empty.</Text>
              <SliderRow label="Move left / right" value={Math.round(selected.panX * 100)} min={-100} max={100} onChange={(v) => onView(selected.id, { panX: v / 100 })} />
              <SliderRow label="Move up / down" value={Math.round(selected.panY * 100)} min={-100} max={100} onChange={(v) => onView(selected.id, { panY: v / 100 })} />
              <ChipRow>
                <Chip label="Reset position" selected={false} action onPress={() => onView(selected.id, { zoom: 1, panX: 0, panY: 0, x: 0, y: 0 })} />
              </ChipRow>
            </>
          ) : null}
        </>
      ) : (
        <Text style={styles.hint}>Tap a photo in the preview to select it. Drag to slide it in its frame, or press and hold, then drag, to move it on the canvas.</Text>
      )}

      <SliderRow label="Gap" value={gap} min={0} max={40} unit=" px" onChange={setGap} />
      <SliderRow label="Margin" value={margin} min={0} max={60} unit=" px" onChange={setMargin} />
      {photoShape === 'rectangle' ? <SliderRow label="Corner radius" value={radius} min={0} max={80} unit=" px" onChange={setRadius} /> : null}

      <Label style={styles.section}>Photo shape</Label>
      <ChipRow>
        {PHOTO_SHAPES.map((s) => (
          <Chip key={s.id} label={s.label} selected={s.id === photoShape} onPress={() => setPhotoShape(s.id)} />
        ))}
      </ChipRow>
      <Text style={styles.hint}>Photos are clipped to this shape. Geometric shapes stay centered; oval and rectangle fill each cell.</Text>

      <Label style={styles.section}>Background</Label>
      <BackgroundControls
        value={{ ...backdrop, color: background }}
        swatches={BACKGROUNDS}
        onChange={({ color, ...patch }, key) =>
          history.change(
            (d) => ({
              ...(color ? { background: color } : null),
              ...(Object.keys(patch).length ? { backdrop: { ...d.backdrop, ...patch } } : null),
              // A JPG can't be see-through, and nothing should show outside a shape.
              ...(d.format === 'jpg' && patch.bgShape && patch.bgShape !== 'full' ? { format: 'png' as const } : null),
            }),
            key,
          )
        }
      />

      <Label style={styles.section}>Canvas size</Label>
      <ChipRow>
        {SHAPES.map((s) => (
          <Chip
            key={s.id}
            label={s.id}
            sublabel={`${s.width}×${s.height}`}
            selected={s.id === shapeId}
            onPress={() => {
              setShapeId(s.id);
              setMoreSizes(false);
            }}
          />
        ))}
        <Chip label="More sizes" sublabel={quickShape ? undefined : `${shape.width}×${shape.height}`} selected={!quickShape} onPress={() => setMoreSizes((m) => !m)} />
      </ChipRow>
      {moreSizes ? <SizePicker selectedId={shapeId} onSelect={(p) => setShapeId(p.id)} /> : null}

      <Label style={styles.section}>Format</Label>
      <ChipRow>
        {FORMAT_ORDER.map((f) => (
          <Chip key={f} label={EXPORT_FORMATS[f].label} selected={f === format} onPress={() => setFormat(f)} />
        ))}
      </ChipRow>
      {EXPORT_FORMATS[format].lossy ? (
        <SliderRow label="Quality" value={quality} min={MIN_QUALITY} max={100} unit="%" onChange={setQuality} />
      ) : null}
    </>
  ) : (
    <Text style={styles.hint}>Layouts, spacing and colors appear once you choose photos.</Text>
  );

  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
      <Workspace
        title="Collage"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
        headerRight={null}
        onUndo={
          history.canUndo
            ? () => {
                setStatus(null);
                history.undo();
              }
            : null
        }
        undoDisabled={busy || exporting}
        active="collage"
        renderAmbience={(box) => {
          const behind = slots[backdropCell]?.image ?? slots.find((s) => s.image)?.image;
          return hasCollage ? (
            <Ambience
              {...backdrop}
              artTick={artTick}
              color={background}
              current={
                behind
                  ? { image: behind, w: behind.width(), h: behind.height(), transform: (x, y, k) => [{ translateX: x }, { translateY: y }, { scale: k }] }
                  : null
              }
              width={box.w}
              height={box.h}
            />
          ) : null;
        }}
        renderCanvas={(box) =>
          hasCollage ? (
            <CollagePreview
              box={box}
              shape={shape}
              slots={slots}
              state={state}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onView={onView}
              onFill={(id) => void addPhotos(undefined, id)}
              onLayer={(id, step) => setSlots((cur) => moveLayer(cur, id, step), `layer-${id}-${Date.now()}`)}
            />
          ) : (
            <View style={styles.empty}>
              <Icon name="collage" size={40} color={Colors.muted} />
              <Text style={styles.emptyTitle}>Make a collage</Text>
              <Text style={styles.emptyText}>
                {Platform.OS === 'web' ? `Drop ${MIN_PHOTOS} to ${MAX_PHOTOS} photos here, or use the button.` : `Choose ${MIN_PHOTOS} to ${MAX_PHOTOS} photos.`} Then
                pick a layout. Your photos stay on this device.
              </Text>
              <PrimaryButton label={opening ? 'Opening…' : 'Choose photos'} icon="images" disabled={opening} onPress={() => addPhotos()} />
            </View>
          )
        }
        specBar={
          hasCollage ? (
            <View style={styles.specRow}>
              {zoomSlot ? <ZoomBadge zoom={zoomSlot.zoom} /> : null}
              <View style={{ flex: 1 }}>
                <SpecBar width={shape.width} height={shape.height} format={format} quality={EXPORT_FORMATS[format].lossy ? quality : null} bytes={null} />
              </View>
            </View>
          ) : null
        }
        panel={panel}
        actions={
          needsPhotos ? (
            <PrimaryButton label={busy ? 'Opening…' : 'Choose photos'} icon="images" disabled={busy} onPress={() => addPhotos()} />
          ) : hasCollage ? (
            <>
              <PrimaryButton label={exporting ? 'Exporting…' : 'Export'} icon="download" disabled={!canExport} onPress={exportCollage} />
              <Button label="Edit further" variant="secondary" disabled={!canExport} onPress={editFurther} />
            </>
          ) : null
        }
        status={dragging ? 'Drop photos to add them' : (status ?? blocked)}
      />
      {starting && owner ? <CurrentPhoto key={starting.key} owner={owner} id={starting.id} onDone={onStart} /> : null}
    </SafeAreaView>
  );
}

/** Frees photos that never reached a cell: their decoded images and their addresses. */
function discard(made: { photo: Pick<PickedPhoto, 'uri'>; image: SkImage | null }[]) {
  made.forEach((m) => {
    m.image?.dispose();
    releaseUri(m.photo.uri);
  });
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Colors.ink },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  specRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.lg },
  layerButtons: {
    position: 'absolute',
    width: LAYER_BUTTONS_W,
    height: LAYER_BUTTONS_H,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.panel,
    borderRadius: Radius.md,
  },
  fill: { width: '100%', height: '100%' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, alignItems: 'center' },
  section: { marginTop: Spacing.lg },
  hint: { color: Colors.muted, fontSize: 15, lineHeight: 22, marginTop: Spacing.md },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  emptyTitle: { ...Type.title, color: Colors.white },
  emptyText: { color: Colors.muted, fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 320 },
  emptyCell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 52,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.pill,
    backgroundColor: Colors.panel,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  addPillText: Type.button,
  layoutThumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: Radius.md,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.line,
  },
  tileOn: { ...selectionGlow, backgroundColor: Colors.raised, borderColor: Colors.chipOn },
  photoThumb: {
    width: 48,
    height: 48,
    minWidth: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.raised,
    borderWidth: 2,
    borderColor: Colors.line,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoThumbOn: { borderColor: Colors.chipOn },
});
