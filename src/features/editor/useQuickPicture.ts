import { Group, Image, type SkImage } from '@shopify/react-native-skia';
import { createElement, useEffect, useRef, useState, type ReactElement } from 'react';

import { drawImage } from '@/lib/drawImage';

import { QUICK, bandCount, nextBudget, quickScale } from './quickSize';

/** What to draw. `key` changes whenever the picture would; the size is in screen pixels. */
export type Job = { key: string; of: SkImage; width: number; height: number; draw: (scale: number) => ReactElement; /** A picture that is always drawn at this size and never in full (a blurred one). */ fixed?: number };

/** How long nothing must change before the picture is drawn in full. */
const STILL_MS = 130;

/** Remembered between photos: how much this device can draw in one step. */
let budget: number = QUICK.first;

type Made = { of: SkImage; image: SkImage };

const turn = () => new Promise((next) => setTimeout(next, 0));

/** The full picture, a band at a time with a turn for the screen between them. Null when it is no longer wanted. */
async function inBands(job: Job, size: { width: number; height: number }, wanted: () => boolean): Promise<SkImage | null> {
  const count = bandCount(size.width * size.height, budget);
  if (count === 1) return drawImage(job.draw(1), size);
  const edge = (i: number) => Math.round((size.height * i) / count);
  const bands: { image: SkImage; y: number }[] = [];
  try {
    for (let i = 0; i < count; i++) {
      await turn();
      if (!wanted()) return null;
      const y = edge(i);
      const image = await drawImage(createElement(Group, { transform: [{ translateY: -y }] }, job.draw(1)), { width: size.width, height: edge(i + 1) - y });
      if (!image) throw new Error('No band');
      bands.push({ image, y });
    }
    const parts = bands.map((b) => createElement(Image, { key: b.y, image: b.image, x: 0, y: b.y, width: b.image.width(), height: b.image.height(), fit: 'fill' }));
    return await drawImage(createElement(Group, null, parts), size);
  } finally {
    bands.forEach((b) => b.image.dispose());
  }
}

/**
 * A slow drawing kept as a picture, so it is worked out once for each change instead of every time the screen is
 * drawn. While changes keep coming it is drawn smaller, and in full when they stop. Steps that come faster than they
 * can be drawn are skipped. Null until the first one is there; `failed` means it can't be done off the screen.
 */
export function useQuickPicture(job: Job | null): { image: SkImage | null; failed: boolean } {
  const [made, setMade] = useState<Made | null>(null);
  const [failed, setFailed] = useState(false);
  const wanted = useRef<Job | null>(null);
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const key = job?.key ?? null;
  const of = job?.of ?? null;
  useEffect(() => {
    wanted.current = job;
    if (!job) {
      setMade(null);
      return;
    }
    const make = async (full: boolean) => {
      if (running.current) return;
      running.current = true;
      try {
        let done = '';
        // Again while something newer is wanted.
        while (alive.current && wanted.current && wanted.current.key !== done) {
          const now = wanted.current;
          const area = now.width * now.height;
          const scale = now.fixed ?? (full ? 1 : quickScale(area, budget));
          const start = performance.now();
          const size = { width: Math.max(1, Math.round(now.width * scale)), height: Math.max(1, Math.round(now.height * scale)) };
          const image = full && !now.fixed ? await inBands(now, size, () => alive.current && wanted.current?.key === now.key) : await drawImage(now.draw(scale), size);
          if (!image) {
            // Something newer came while the bands were drawn: that one is next, quickly.
            if (!full) throw new Error('No picture');
            full = false;
            continue;
          }
          if (!full && !now.fixed) budget = nextBudget(Math.min(budget, Math.max(area, QUICK.least)), performance.now() - start);
          done = now.key;
          full = false;
          // The filter may have been taken off, or another photo opened, in the meantime.
          if (alive.current && wanted.current?.of === now.of) setMade({ of: now.of, image });
          else image.dispose();
          // Give the screen a turn before the next step.
          await turn();
        }
      } catch {
        if (alive.current) setFailed(true);
      } finally {
        running.current = false;
      }
    };
    void make(false);
    if (job.fixed) return;
    let timer = setTimeout(function finish() {
      if (running.current) timer = setTimeout(finish, 30);
      else if (quickScale(job.width * job.height, budget) < 1 || wanted.current?.key !== key) void make(true);
    }, STILL_MS);
    return () => clearTimeout(timer);
    // `key` holds everything the drawing depends on besides the photo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, of]);

  // The last picture is let go once the one after it is on the screen.
  useEffect(() => {
    if (!made) return;
    return () => {
      setTimeout(() => made.image.dispose(), 400);
    };
  }, [made]);

  return { image: made && made.of === of ? made.image : null, failed };
}
