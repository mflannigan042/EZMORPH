import { ImageFormat, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Platform, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { pressedProps } from '@/components/a11y';
import { selectionGlow } from '@/components/gradient';
import { IconButton } from '@/components/IconButton';
import { PremiumMark, premiumLabel } from '@/components/PremiumMark';
import { usePremiumPrompt } from '@/components/PremiumPrompt';
import { steady } from '@/components/steady';
import { Chip } from '@/components/ui';
import { Colors, Radius, Spacing, Type } from '@/constants/theme';
import { useEditor } from '@/features/editor/EditorContext';
import { LOOKS, NO_ADJUSTMENTS, buildMatrix, type Look } from '@/features/editor/looks';
import { isPremiumLook } from '@/features/editor/premium';
import { EffectThumb } from '@/features/editor/EditorCanvas';
import { effectFor } from '@/features/editor/effects';
import { renderEdit } from '@/features/export/render';
import { whenCalm } from '@/lib/busy';
import { drawImage } from '@/lib/drawImage';

/** Thumbnail pixels (drawn at half that, so it stays sharp on dense screens). */
const THUMB_PX = 144;
const ITEM_W = 104;
const HOVER_MS = 120;
const COUNT = LOOKS.length;
/** The list repeats, so it can be scrolled round and round; it is put back in the middle copy when it stops. */
const COPIES = 3;
const LOOPED = Array.from({ length: COUNT * COPIES }, (_, i) => LOOKS[i % COUNT]);
const IDENTITY = buildMatrix('original', NO_ADJUSTMENTS, 100);

/** Finished thumbnails of the last photos, so coming back to Filters shows them at once. */
const kept = new WeakMap<SkImage, { key: string; uris: Map<string, string> }>();

/** Draws the thumbnails one at a time, while nothing is being moved, and hands over what there is after each. */
async function drawThumbs(base: SkImage, onReady: (uris: Map<string, string>) => void, live: () => boolean) {
  const uris = new Map([['original', `data:image/jpeg;base64,${base.encodeToBase64(ImageFormat.JPEG, 80)}`]]);
  onReady(new Map(uris));
  const effects = LOOKS.map((l) => effectFor(l.id)).filter((e) => e !== null);
  for (const effect of effects) {
    await whenCalm();
    if (!live()) return;
    const thumb = await drawImage(<EffectThumb image={base} effect={effect} size={THUMB_PX} />, { width: THUMB_PX, height: THUMB_PX });
    if (!thumb) return;
    uris.set(effect.id, `data:image/jpeg;base64,${thumb.encodeToBase64(ImageFormat.JPEG, 80)}`);
    thumb.dispose();
    onReady(new Map(uris));
  }
}

/** The filters themselves. On its own, so that moving a slider doesn't draw every one of them again. */
const Strip = steady(function Strip({
  look,
  uris,
  isPaid,
  onChoose,
  onTry,
}: {
  look: string;
  uris: Map<string, string> | null;
  isPaid: boolean;
  onChoose: (id: string) => void;
  onTry: (id: string | null, wait?: number) => void;
}) {
  const list = useRef<FlatList<Look>>(null);
  const offset = useRef(0);
  const width = useRef(0);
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
    if (Platform.OS !== 'web') return;
    const el = (list.current as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);
  const chosen = Math.max(0, LOOKS.findIndex((l) => l.id === look));
  return (
    <View style={styles.drawer}>
      <IconButton big icon="back" label="Previous filters" onPress={() => turn(-1)} />
      <FlatList
        ref={list}
        horizontal
        data={LOOPED}
        keyExtractor={(_, i) => String(i)}
        extraData={[look, uris, isPaid]}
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
          const on = look === item.id;
          const uri = uris?.get(item.id);
          const premium = isPremiumLook(item.id);
          const locked = premium && !isPaid && !on;
          // Only the middle copy is read out, so a screen reader meets each filter once.
          const copy = index < COUNT || index >= COUNT * 2;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={premiumLabel(`Filter: ${item.name}`, premium, locked)}
              aria-hidden={copy}
              focusable={!copy}
              {...pressedProps(on)}
              onPress={() => onChoose(item.id)}
              onHoverIn={() => onTry(item.id, HOVER_MS)}
              onHoverOut={() => onTry(null)}
              onPressIn={() => onTry(item.id)}
              onPressOut={() => onTry(null)}
              style={styles.item}>
              <View style={[styles.thumb, on && styles.thumbOn]}>
                {uri ? <Image source={{ uri }} style={styles.picture} accessibilityIgnoresInvertColors /> : null}
                {premium ? <PremiumMark locked={locked} style={styles.mark} /> : null}
              </View>
              <Text style={[styles.label, on && styles.labelOn]} numberOfLines={1}>
                {item.name}
              </Text>
            </Pressable>
          );
        }}
      />
      <View style={styles.next}>
        <IconButton big icon="back" label="More filters" onPress={() => turn(1)} />
      </View>
    </View>
  );
});

/**
 * The filter picker: a slim drawer over the bottom of the preview, so the preview keeps the size it has on every
 * other tool. Each filter shows the photo as it is being edited. Pointing at one (or holding it) tries it on the
 * preview; pressing it chooses it.
 */
export function FilterDrawer() {
  const { doc, preview: image, state, fonts, edit, setHoverLookId, isPaid } = useEditor();
  const askForPlan = usePremiumPrompt();
  const [open, setOpen] = useState(true);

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

  /** Chooses a filter. A locked one can be tried on, not chosen; one the photo already has stays usable. */
  const choose = (id: string) => {
    if (isPremiumLook(id) && !isPaid && id !== doc.look) {
      tryOn(null);
      askForPlan('filter');
    } else edit({ look: id }, 'look');
  };

  if (!image) return null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Chip
        label={open ? 'Hide filters' : 'Show filters'}
        selected={false}
        action
        big
        onPress={() => {
          tryOn(null);
          setOpen(!open);
        }}
      />
      {open ? (
        <Strip look={doc.look} uris={uris} isPaid={isPaid} onChoose={choose} onTry={tryOn} />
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
  thumb: { width: 72, height: 72, borderRadius: Radius.sm, borderWidth: 2, borderColor: 'transparent', backgroundColor: Colors.raised, overflow: 'hidden' },
  thumbOn: { ...selectionGlow, borderColor: Colors.chipOn },
  // On its own dark patch, so the star reads on any photo.
  mark: { position: 'absolute', top: 2, right: 2, padding: 2, borderRadius: Radius.sm, backgroundColor: Colors.scrim },
  picture: { width: '100%', height: '100%' },
  label: { ...Type.button, fontSize: 15, maxWidth: ITEM_W - 4 },
  labelOn: { color: Colors.chipOn },
});
