import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { PixelRatio, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconButton } from '@/components/IconButton';
import { useLayoutMode } from '@/components/layout/useLayoutMode';
import { ownsTouch } from '@/components/touch';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { borderPad, photoRoom, photoSlack, shapeCloseUp, shapeOf } from '@/features/background/shape';
import { GARLAND } from '@/features/art/artIds';
import { copyIsSharp } from '@/features/editor/previewPhoto';
import { slideAt, slideFit, slideOf } from '@/features/editor/slideView';
import { EditorCanvas, placeLayers } from '@/features/editor/EditorCanvas';
import { useEditor } from '@/features/editor/EditorContext';
import { clamp01, hitTest, moveLayer, type Layer } from '@/features/editor/layers';
import { buildMatrix } from '@/features/editor/looks';
import { effectFor } from '@/features/editor/effects';
import { fitLayout, croppedSize, panFromDrag, pinchZoom } from '@/features/editor/fit';

/** Space kept clear around the preview inside the canvas area. A phone has none to spare: the photo is what matters. */
const STAGE_MARGIN = { phone: 4, desktop: 10 };
const SHAPE_MARGIN = { phone: 2, desktop: 6 };

/**
 * The preview: the Skia canvas sized to fit the space it is given, with the photo and layer touch handling on top.
 * Lives in its own component because the workspace shell measures the space and hands it in.
 */
export function Stage({ box, onTouching, slideNowRef }: { box: { w: number; h: number }; onTouching: (on: boolean) => void; slideNowRef: RefObject<number> }) {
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

const styles = StyleSheet.create({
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
});
