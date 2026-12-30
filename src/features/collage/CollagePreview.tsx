import { Canvas, Path, Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';
import { HoverPressable } from '@/components/HoverPressable';
import { IconButton } from '@/components/IconButton';
import { useLayoutMode } from '@/components/layout/useLayoutMode';
import { ownsTouch } from '@/components/touch';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { Checkerboard } from '@/features/editor/EditorCanvas';
import { CollageScene, collageGeometry, type CellView, type CollageState } from '@/features/collage/CollageScene';
import { hasMovedPhoto, markPhotoMoved } from '@/features/collage/CollageGuide';
import { clampOffset, topCellAt } from '@/features/collage/cellMovement';
import { type Rect } from '@/features/collage/layouts';
import { photoShapeBounds, photoShapePath, type PhotoShapeId } from '@/features/collage/photoShapes';
import { fitLayout, panFromDrag } from '@/features/editor/fit';

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;
export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
const PREVIEW_PAD = { phone: 6, desktop: 16 };

export type Slot = CellView & { id: string; uri: string; name: string; image: SkImage | null };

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

/** `hold` waits to see whether the finger stays still; `move` carries the picture; `pan` slides it inside its frame. */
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
  /** It was carried somewhere, not only picked up. */
  moved?: boolean;
};

/** How long a still press takes to pick a picture up, and how far a finger may drift while it does. */
const HOLD_MS = 350;
const HOLD_SLOP = 8;
const LAYER_BUTTONS_W = 164;
const LAYER_BUTTONS_H = 84;

/**
 * The collage at the chosen canvas size, fitted into the box. Drag to move a photo inside its cell;
 * choose a target cell in the Photos controls to swap photo positions.
 */
export function CollagePreview({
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
  // A reminder over the preview until the person has moved a photo once.
  const [remind, setRemind] = useState(() => !hasMovedPhoto());
  const stopHold = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };
  const endDrag = () => {
    stopHold();
    if (remind && drag.current?.mode === 'move' && drag.current.moved) {
      markPhotoMoved();
      setRemind(false);
    }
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
              p.moved = true;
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
            <IconButton big icon="moveBackward" label="Move behind" caption="Behind" tone="ghost" disabled={order[0] === selected} onPress={() => onLayer(slots[selected].id, -1)} />
            <IconButton big icon="moveForward" label="Move in front" caption="In front" tone="ghost" disabled={order[order.length - 1] === selected} onPress={() => onLayer(slots[selected].id, 1)} />
          </View>
        ) : null}
        {slots.map((s, i) =>
          s.image ? null : (
            <HoverPressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`Add photo to cell ${i + 1}`}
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
                <Text style={styles.addPillText}>Add photo</Text>
              </View>
            </HoverPressable>
          ),
        )}
      </View>
      {remind && !lifted && slots.some((s) => s.image) ? (
        <View pointerEvents="none" style={styles.reminder}>
          <Text style={styles.reminderText}>Press and hold a photo to move it</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  layerButtons: {
    position: 'absolute',
    width: LAYER_BUTTONS_W,
    height: LAYER_BUTTONS_H,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.panel,
    borderRadius: Radius.md,
  },
  reminder: { position: 'absolute', top: Spacing.md, alignSelf: 'center', maxWidth: '94%', paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: Radius.pill, backgroundColor: Colors.veil },
  reminderText: { ...Type.button, textAlign: 'center' },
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
});
