import { ImageFormat, Skia, drawAsImage, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Platform, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { pressedProps } from '@/components/a11y';
import { selectionGlow } from '@/components/gradient';
import { IconButton } from '@/components/IconButton';
import { Chip } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useEditor } from '@/features/editor/EditorContext';
import { LOOKS, NO_ADJUSTMENTS, buildMatrix, type Adjustments, type Look } from '@/features/editor/looks';
import { EffectStrip } from '@/features/editor/EditorCanvas';
import { effectFor } from '@/features/editor/effects';
import { renderEdit } from '@/features/export/render';

/** Thumbnail pixels (drawn at half that, so it stays sharp on dense screens). */
const THUMB_PX = 128;
const ITEM_W = 72;
const COUNT = LOOKS.length;
/** The list repeats, so it can be scrolled round and round; it is put back in the middle copy when it stops. */
const COPIES = 3;
const LOOPED = Array.from({ length: COUNT * COPIES }, (_, i) => LOOKS[i % COUNT]);
const IDENTITY = buildMatrix('original', NO_ADJUSTMENTS, 100);

/** The photo with one filter, drawn on the CPU so that many thumbnails never use up the browser's graphics contexts. */
function filtered(base: SkImage, matrix: number[]): string | null {
  const surface = Skia.Surface.Make(THUMB_PX, THUMB_PX);
  if (!surface) return null;
  const paint = Skia.Paint();
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix(matrix));
  surface.getCanvas().drawImage(base, 0, 0, paint);
  surface.flush();
  const shot = surface.makeImageSnapshot();
  const data = shot.encodeToBase64(ImageFormat.JPEG, 80);
  shot.dispose();
  surface.dispose();
  return `data:image/jpeg;base64,${data}`;
}

/** The thumbnails, by filter id. The filters are slow on the CPU, so all of them share one drawing on the graphics chip. */
async function effectThumbs(base: SkImage, adj: Adjustments, strength: number): Promise<Map<string, string>> {
  const made = new Map<string, string>();
  const effects = LOOKS.map((l) => effectFor(l.id, strength, adj)).filter((e) => e !== null);
  if (!effects.length) return made;
  const strip = await drawAsImage(<EffectStrip image={base} effects={effects} cell={THUMB_PX} />, { width: THUMB_PX * effects.length, height: THUMB_PX });
  const surface = Skia.Surface.Make(THUMB_PX, THUMB_PX);
  if (!strip || !surface) return made;
  effects.forEach((e, i) => {
    surface.getCanvas().clear(Skia.Color('black'));
    surface.getCanvas().drawImage(strip, -i * THUMB_PX, 0);
    surface.flush();
    const shot = surface.makeImageSnapshot();
    made.set(e.id, `data:image/jpeg;base64,${shot.encodeToBase64(ImageFormat.JPEG, 80)}`);
    shot.dispose();
  });
  surface.dispose();
  return made;
}

/**
 * The filter picker: a slim drawer over the bottom of the preview, so the preview keeps the size it has on every
 * other tool. Each filter shows the photo as it is being edited. Pointing at one (or holding it) tries it on the
 * preview; pressing it chooses it.
 */
export function FilterDrawer() {
  const { doc, image, state, fonts, preset, edit, setHoverLookId } = useEditor();
  const [open, setOpen] = useState(true);
  const list = useRef<FlatList<Look>>(null);
  const offset = useRef(0);
  const width = useRef(0);

  // The photo cropped and turned as it is now, small and square. Filters are drawn from this.
  const [base, setBase] = useState<{ image: SkImage; key: string } | null>(null);
  const baseKey = image ? JSON.stringify([image.width(), image.height(), state.rotation, state.flipH, state.flipV, state.crop, state.cropX, state.cropY]) : '';
  useEffect(() => {
    if (!image) return;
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
      .then((made) => live && setBase({ image: made, key: baseKey }))
      .catch(() => {});
    return () => {
      live = false;
    };
    // `baseKey` holds everything in `state` that changes this picture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image, baseKey, preset.id]);

  // Thumbnails are made as they come into view and kept until the photo or the adjustments change.
  const thumbKey = `${base?.key}|${JSON.stringify([doc.adj, doc.lookStrength])}`;
  const [cache] = useState(() => new Map<string, Map<string, string | null>>());
  const thumb = (look: Look) => {
    if (!base) return null;
    let made = cache.get(thumbKey);
    if (!made) {
      cache.clear();
      cache.set(thumbKey, (made = new Map()));
    }
    let uri = made.get(look.id);
    // A filter shows its rough color until the real drawing is ready.
    if (uri === undefined) made.set(look.id, (uri = filtered(base.image, buildMatrix(look.id, doc.adj, doc.lookStrength))));
    return (drawn?.key === thumbKey && drawn.uris.get(look.id)) || uri;
  };

  const [drawn, setDrawn] = useState<{ key: string; uris: Map<string, string> } | null>(null);
  useEffect(() => {
    if (!base || !open) return;
    let live = true;
    effectThumbs(base.image, doc.adj, doc.lookStrength)
      .then((uris) => live && setDrawn({ key: thumbKey, uris }))
      .catch(() => {});
    return () => {
      live = false;
    };
    // `thumbKey` holds the adjustments and the strength.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, open, thumbKey]);

  // Never leave a tried-on filter on the preview after the drawer goes.
  useEffect(() => () => setHoverLookId(null), [setHoverLookId]);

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
          setHoverLookId(null);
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
            extraData={`${thumbKey}|${doc.look}|${drawn?.key}`}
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
              const uri = thumb(item);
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
                  onHoverIn={() => setHoverLookId(item.id)}
                  onHoverOut={() => setHoverLookId(null)}
                  onPressIn={() => setHoverLookId(item.id)}
                  onPressOut={() => setHoverLookId(null)}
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
