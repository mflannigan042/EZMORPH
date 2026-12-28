import { ImageFormat, Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Platform, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { pressedProps } from '@/components/a11y';
import { selectionGlow } from '@/components/gradient';
import { IconButton } from '@/components/IconButton';
import { Chip } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useEditor } from '@/features/editor/EditorContext';
import { LOOKS, NO_ADJUSTMENTS, buildMatrix, type Look } from '@/features/editor/looks';
import { EffectStrip } from '@/features/editor/EditorCanvas';
import { effectFor } from '@/features/editor/effects';
import { renderEdit } from '@/features/export/render';
import { drawImage } from '@/lib/drawImage';

/** Thumbnail pixels (drawn at half that, so it stays sharp on dense screens). */
const THUMB_PX = 128;
const ITEM_W = 72;
const HOVER_MS = 120;
const COUNT = LOOKS.length;
/** The list repeats, so it can be scrolled round and round; it is put back in the middle copy when it stops. */
const COPIES = 3;
const LOOPED = Array.from({ length: COUNT * COPIES }, (_, i) => LOOKS[i % COUNT]);
const IDENTITY = buildMatrix('original', NO_ADJUSTMENTS, 100);

/** How many filters are drawn before the screen gets a turn, so opening the drawer never freezes it. */
const GROUP = 3;

/** Finished thumbnails of the last photos, so coming back to Filters shows them at once. */
const kept = new WeakMap<SkImage, { key: string; uris: Map<string, string> }>();

/** Draws the thumbnails a few at a time and hands over each group. The groups share one graphics context (drawImage). */
async function drawThumbs(base: SkImage, onReady: (uris: Map<string, string>) => void, live: () => boolean) {
  const uris = new Map([['original', `data:image/jpeg;base64,${base.encodeToBase64(ImageFormat.JPEG, 80)}`]]);
  onReady(new Map(uris));
  const effects = LOOKS.map((l) => effectFor(l.id)).filter((e) => e !== null);
  const surface = Skia.Surface.Make(THUMB_PX, THUMB_PX);
  if (!surface) return;
  for (let at = 0; at < effects.length; at += GROUP) {
    await new Promise((next) => setTimeout(next, 0));
    if (!live()) break;
    const group = effects.slice(at, at + GROUP);
    const strip = await drawImage(<EffectStrip image={base} effects={group} cell={THUMB_PX} />, { width: THUMB_PX * group.length, height: THUMB_PX });
    if (!strip) break;
    group.forEach((e, i) => {
      surface.getCanvas().clear(Skia.Color('black'));
      surface.getCanvas().drawImage(strip, -i * THUMB_PX, 0);
      surface.flush();
      const shot = surface.makeImageSnapshot();
      uris.set(e.id, `data:image/jpeg;base64,${shot.encodeToBase64(ImageFormat.JPEG, 80)}`);
      shot.dispose();
    });
    strip.dispose();
    onReady(new Map(uris));
  }
  surface.dispose();
}

/**
 * The filter picker: a slim drawer over the bottom of the preview, so the preview keeps the size it has on every
 * other tool. Each filter shows the photo as it is being edited. Pointing at one (or holding it) tries it on the
 * preview; pressing it chooses it.
 */
export function FilterDrawer() {
  const { doc, preview: image, state, fonts, edit, setHoverLookId } = useEditor();
  const [open, setOpen] = useState(true);
  const list = useRef<FlatList<Look>>(null);
  const offset = useRef(0);
  const width = useRef(0);

  // The photo cropped and turned as it is now, small and square. Filters are drawn from this.
  // Thumbnails show each filter at full strength without the adjustments: redoing all of them for every step of a
  // slider is what made the sliders slow.
  const [drawn, setDrawn] = useState<{ key: string; uris: Map<string, string> } | null>(null);
  const baseKey = image ? JSON.stringify([image.width(), image.height(), state.rotation, state.flipH, state.flipV, state.crop, state.cropX, state.cropY]) : '';
  const uris = (drawn?.key === baseKey && drawn.uris) || (image && kept.get(image)?.key === baseKey && kept.get(image)!.uris) || null;
  useEffect(() => {
    if (!image || !open) return;
    if (kept.get(image)?.key === baseKey) return;
    let live = true;
    renderEdit({
      image,
      width: THUMB_PX,
      height: THUMB_PX,
      fonts,
      state: {
        ...state,
        fit: 'cover',
        zoom: 1,
        panX: 0,
        panY: 0,
        padding: 0,
        radius: 0,
        shadow: false,
        frame: 'none',
        matrix: IDENTITY,
        effect: null,
        vignette: 0,
        sharpen: 0,
        clarity: 0,
        grain: 0,
        layers: [],
        slides: 1,
      },
    })
      .then((base) =>
        drawThumbs(
          base,
          (uris) => {
            if (!live) return;
            const made = { key: baseKey, uris };
            if (uris.size === COUNT) kept.set(image, made);
            setDrawn(made);
          },
          () => live,
        ),
      )
      .catch(() => {});
    return () => {
      live = false;
    };
    // `baseKey` holds everything in `state` that changes this picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image, baseKey, open]);

  // Never leave a tried-on filter on the preview after the drawer goes.
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Tries a filter on the preview. With a pause for the mouse, so sweeping over the row doesn't draw every one. */
  const tryOn = (id: string | null, wait = 0) => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    if (wait) hoverTimer.current = setTimeout(() => setHoverLookId(id), wait);
    else setHoverLookId(id);
  };
  useEffect(
    () => () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
      setHoverLookId(null);
    },
    [setHoverLookId],
  );

  const scrollTo = (x: number, animated = true) => {
    offset.current = x;
    list.current?.scrollToOffset({ offset: x, animated });
  };
  const turn = (direction: 1 | -1) => scrollTo(offset.current + direction * Math.max(ITEM_W, width.current - ITEM_W));
  /** Jumps a whole copy back towards the middle. The copies are identical, so nothing visibly moves. */
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    let x = e.nativeEvent.contentOffset.x;
    const span = COUNT * ITEM_W;
    if (x < span / 2) scrollTo((x += span), false);
    else if (x > span * 1.5) scrollTo((x -= span), false);
    offset.current = x;
  };

  // On the web an ordinary mouse wheel turns the carousel.
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const el = (list.current as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [open, image]);

  if (!image) return null;
  const chosen = Math.max(0, LOOKS.findIndex((l) => l.id === doc.look));

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Chip
        label={open ? 'Hide filters' : 'Show filters'}
        selected={false}
        action
        onPress={() => {
          tryOn(null);
          setOpen(!open);
        }}
      />
      {open ? (
        <View style={styles.drawer}>
          <IconButton icon="back" label="Previous filters" onPress={() => turn(-1)} />
          <FlatList
            ref={list}
            horizontal
            data={LOOPED}
            keyExtractor={(_, i) => String(i)}
            extraData={`${doc.look}|${drawn?.key}|${uris?.size}`}
            style={styles.list}
            showsHorizontalScrollIndicator={false}
            getItemLayout={(_, index) => ({ length: ITEM_W, offset: ITEM_W * index, index })}
            initialScrollIndex={COUNT + Math.max(0, chosen - 1)}
            initialNumToRender={12}
            windowSize={3}
            scrollEventThrottle={16}
            onScroll={onScroll}
            onLayout={(e) => {
              width.current = e.nativeEvent.layout.width;
              if (!offset.current) offset.current = (COUNT + Math.max(0, chosen - 1)) * ITEM_W;
            }}
            renderItem={({ item, index }) => {
              const on = doc.look === item.id;
              const uri = uris?.get(item.id);
              // Only the middle copy is read out, so a screen reader meets each filter once.
              const copy = index < COUNT || index >= COUNT * 2;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Filter: ${item.name}`}
                  aria-hidden={copy}
                  focusable={!copy}
                  {...pressedProps(on)}
                  onPress={() => edit({ look: item.id }, 'look')}
                  onHoverIn={() => tryOn(item.id, HOVER_MS)}
                  onHoverOut={() => tryOn(null)}
                  onPressIn={() => tryOn(item.id)}
                  onPressOut={() => tryOn(null)}
                  style={styles.item}>
                  <View style={[styles.thumb, on && styles.thumbOn]}>
                    {uri ? <Image source={{ uri }} style={styles.picture} accessibilityIgnoresInvertColors /> : null}
                  </View>
                  <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1}>
                    {item.name}
                  </Text>
                </Pressable>
              );
            }}
          />
          <View style={styles.next}>
            <IconButton icon="back" label="More filters" onPress={() => turn(1)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', gap: Spacing.xs },
  drawer: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    backgroundColor: Colors.scrim,
  },
  list: { flex: 1 },
  next: { transform: [{ rotate: '180deg' }] },
  item: { width: ITEM_W, alignItems: 'center', gap: 2, paddingVertical: 2 },
  thumb: { width: 60, height: 60, borderRadius: Radius.sm, borderWidth: 2, borderColor: 'transparent', backgroundColor: Colors.raised, overflow: 'hidden' },
  thumbOn: { ...selectionGlow, borderColor: Colors.chipOn },
  picture: { width: '100%', height: '100%' },
  label: { color: Colors.cream, fontSize: 11, maxWidth: ITEM_W - 4 },
  labelOn: { color: Colors.chipOn, fontWeight: '700' },
});
