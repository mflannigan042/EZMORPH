import { Fill, Group, Image, RoundedRect, drawAsImage, rect, rrect, type SkImage } from '@shopify/react-native-skia';

import { fitLayout } from '@/features/editor/fit';

import { cellRects, pickLayout } from './layouts';

/** Gap, margin and corner radius are set at this canvas width and scale with it. */
export const REFERENCE_WIDTH = 1080;

export type CellView = { zoom: number; panX: number; panY: number };

export type CollageState = {
  layoutId: string;
  gap: number;
  margin: number;
  radius: number;
  background: string;
  cells: CellView[];
};

type SceneProps = {
  /** One per cell; null is an empty cell. */
  images: (SkImage | null)[];
  width: number;
  height: number;
  state: CollageState;
};

/** The size of one photo cell, shared by the preview's touch handling and the drawing. */
export function collageGeometry(count: number, width: number, height: number, state: CollageState) {
  const k = width / REFERENCE_WIDTH;
  const rects = cellRects(pickLayout(state.layoutId, count), width, height, state.gap * k, state.margin * k);
  return { rects, radius: state.radius * k };
}

/**
 * The whole collage at any size. Every measure is relative to `width`, so the on-screen preview and the
 * full-size export (`renderCollage`) are the same picture.
 */
export function CollageScene({ images, width, height, state }: SceneProps) {
  const { rects, radius } = collageGeometry(images.length, width, height, state);
  return (
    <Group>
      <Fill color={state.background} />
      {rects.map((r, i) => {
        const image = images[i];
        if (r.w <= 0 || r.h <= 0) return null;
        const r2 = Math.min(radius, r.w / 2, r.h / 2);
        if (!image) return <RoundedRect key={i} x={r.x} y={r.y} width={r.w} height={r.h} r={r2} color="rgba(147,164,172,0.35)" />;
        const iw = image.width();
        const ih = image.height();
        const view = state.cells[i] ?? { zoom: 1, panX: 0, panY: 0 };
        const { s, dx, dy } = fitLayout({ ow: iw, oh: ih, width: r.w, height: r.h, pad: 0, fit: 'cover', ...view });
        return (
          <Group key={i} clip={rrect(rect(r.x, r.y, r.w, r.h), r2, r2)}>
            <Group transform={[{ translateX: r.x + dx }, { translateY: r.y + dy }, { scale: s }]}>
              <Image image={image} x={0} y={0} width={iw} height={ih} fit="fill" />
            </Group>
          </Group>
        );
      })}
    </Group>
  );
}

/** The collage drawn at exactly `width` x `height` pixels. */
export async function renderCollage({ images, width, height, state }: SceneProps): Promise<SkImage> {
  const img = await drawAsImage(<CollageScene images={images} width={width} height={height} state={state} />, { width, height });
  if (!img) throw new Error('Rendering failed');
  return img;
}
