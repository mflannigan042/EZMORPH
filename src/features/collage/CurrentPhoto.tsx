import { Skia, useFonts, type SkImage, type SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';

import { aiResultUri } from '@/features/ai/resultUri';
import { MAX_OUTPUT_PIXELS } from '@/features/ai/upscale';
import { releaseUri } from '@/features/batch/releaseUri';
import { currentEdits } from '@/features/current/currentPhoto';
import { cropOf, editStateFromDoc, restoreDoc, type Doc } from '@/features/editor/doc';
import { FONT_SOURCES } from '@/features/editor/fonts';
import { buildMatrix } from '@/features/editor/looks';
import { renderEdit, renderSlide, skiaEncoder } from '@/features/export/render';
import { loadProject } from '@/features/projects/store';
import { originalOutputSize } from '@/features/sizes/originalSize';
import { resolvePreset } from '@/features/sizes/resolvePreset';

/** Longest side it is drawn at. Plenty for a cell of a collage. */
const MOST_PX = 2400;

type Opened = { doc: Doc; uri: string };
export type MadePhoto = { uri: string; image: SkImage };

/** The photo being worked on, drawn with its edits as an export would be. Of a carousel, the first slide. */
async function drawEdited({ doc, uri }: Opened, fonts: SkTypefaceFontProvider | null): Promise<MadePhoto> {
  const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri));
  if (!image) throw new Error('The current photo could not be opened');
  try {
    const original = originalOutputSize(image.width(), image.height(), doc.rotation, cropOf(doc), MAX_OUTPUT_PIXELS);
    const preset = resolvePreset(doc, original);
    const k = Math.min(1, MOST_PX / Math.max(preset.width, preset.height));
    const [width, height] = [Math.round(preset.width * k), Math.round(preset.height * k)];
    const fullWidth = width * doc.slides;
    const state = editStateFromDoc(doc, buildMatrix(doc.look, doc.adj, doc.lookStrength), doc.presetId === 'original' ? null : (preset.width * doc.slides) / preset.height);
    const drawn = doc.slides > 1 ? await renderSlide({ image, width, height, state, fonts, index: 0, fullWidth }) : await renderEdit({ image, width, height, state, fonts });
    // Kept see-through where the edit is.
    const clear = doc.background === 'transparent' || (doc.bgShape ?? 'full') !== 'full';
    const base64 = clear ? skiaEncoder(drawn)('png', 100) : skiaEncoder(drawn)('jpg', 92);
    return { uri: await aiResultUri(base64, clear ? 'image/png' : 'image/jpeg'), image: drawn };
  } finally {
    image.dispose();
  }
}

function Draw({ opened, fonts, onDone }: { opened: Opened; fonts: SkTypefaceFontProvider | null; onDone: (made: MadePhoto | null) => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    let live = true;
    drawEdited(opened, fonts)
      .then(
        (made) => (live ? done.current(made) : made.image.dispose()),
        () => live && done.current(null),
      )
      .finally(() => releaseUri(opened.uri));
    return () => {
      live = false;
    };
  }, [opened, fonts]);
  return null;
}

/** Text and stickers need the fonts, which take a moment to load. */
function DrawWithFonts(p: { opened: Opened; onDone: (made: MadePhoto | null) => void }) {
  const fonts = useFonts(FONT_SOURCES);
  return fonts ? <Draw {...p} fonts={fonts} /> : null;
}

/**
 * Makes a picture of the photo being worked on, with its edits, and hands it over (null if it can't be). Shows nothing:
 * put it on the page while the picture is wanted.
 */
export function CurrentPhoto({ owner, id, onDone }: { owner: string; id: string; onDone: (made: MadePhoto | null) => void }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    let live = true;
    loadProject(owner, id).then(
      (p) => {
        if (!live) return releaseUri(p?.imageUri);
        // Edits made a moment ago may not be saved yet, so the ones in memory win.
        if (p) setOpened({ doc: currentEdits(owner, id) ?? restoreDoc(p.doc), uri: p.imageUri });
        else done.current(null);
      },
      () => live && done.current(null),
    );
    return () => {
      live = false;
    };
  }, [owner, id]);
  if (!opened) return null;
  return opened.doc.layers.length ? <DrawWithFonts opened={opened} onDone={onDone} /> : <Draw opened={opened} fonts={null} onDone={onDone} />;
}
