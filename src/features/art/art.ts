import { Skia, type SkImage } from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';
import { useEffect, useState } from 'react';

import { artIn, type ArtId, type ArtUser } from './artIds';

/** Our own pictures, drawn by scripts/art/draw.py. They are not read until an edit uses one, so they cost nothing until then. */
const FILES: Record<ArtId, number> = {
  slate: require('@/assets/images/art-slate.webp'),
  garland: require('@/assets/images/art-garland.webp'),
};

const ready = new Map<ArtId, SkImage>();
const loading = new Map<ArtId, Promise<void>>();

/** The picture, once it has been loaded; null before. */
export const artImage = (id: ArtId): SkImage | null => ready.get(id) ?? null;

function load(id: ArtId): Promise<void> {
  let job = loading.get(id);
  if (!job) {
    job = (async () => {
      const asset = Asset.fromModule(FILES[id]);
      await asset.downloadAsync();
      const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(asset.localUri ?? asset.uri));
      if (!image) throw new Error(`Could not open the ${id} picture`);
      ready.set(id, image);
    })();
    loading.set(id, job);
    // A failed load (offline, say) is tried again the next time.
    job.catch(() => loading.delete(id));
  }
  return job;
}

/** Waits for every picture an edit uses. Call before drawing a file, so none is left out of it. */
export async function loadArtFor(edit: ArtUser): Promise<void> {
  await Promise.all(artIn(edit).map(load));
}

/**
 * Loads the pictures an edit on screen uses. The number goes up when they are there: hand it to what draws them
 * (`artTick`), because nothing else about the edit changes and React would keep the drawing without them.
 */
export function useArt(edit: ArtUser): number {
  const [loaded, setLoaded] = useState(0);
  const wanted = artIn(edit).join();
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    const ids = wanted.split(',') as ArtId[];
    if (ids.every((id) => ready.has(id))) return;
    Promise.all(ids.map(load))
      .then(() => live && setLoaded((n) => n + 1))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [wanted]);
  return loaded;
}
