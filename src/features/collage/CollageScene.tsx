import { Group, Image, Path, Rect as SkRect, Skia, type SkImage } from '@shopify/react-native-skia';

import { loadArtFor } from '@/features/art/art';
import { Backdrop } from '@/features/background/Backdrop';
import { shapeOf, shapeRoom } from '@/features/background/shape';
import type { BackdropSettings, BackgroundKind } from '@/features/background/spec';
import { fitLayout } from '@/features/editor/fit';

import { drawOrder, placeRect, type Placement } from './cellMovement';
import { photoShapeBounds, photoShapePath, type PhotoShapeId } from './photoShapes';
import { cellRects, pickLayout } from './layouts';
import { drawImage } from '@/lib/drawImage';

/** Gap, margin and corner radius are set at this canvas width and scale with it. */
const REFERENCE_WIDTH = 1080;

export type CellView = { zoom: number; panX: number; panY: number } & Placement;

export type CollageState = {
  layoutId: string;
  gap: number;
  margin: number;
  radius: number;
  photoShape: PhotoShapeId;
  /** The background color. */
  background: string;
  /** White under a shaped background when the format can't be see-through. */
  matte?: string;
  /** A color when unset. `current` is the cell whose photo a photo background uses. */
  backdrop?: BackdropSettings & { kind: BackgroundKind; current: number };
  cells: CellView[];
};

type SceneProps = {
  /** One per cell; null is an empty cell. */
  images: (SkImage | null)[];
  width: number;
  height: number;
  state: CollageState;
};

/** Where each photo cell is now, shared by the preview's touch handling and the drawing. */
export function collageGeometry(count: number, width: number, height: number, state: CollageState) {
  const k = width / REFERENCE_WIDTH;
  // A shaped background keeps the cells inside the shape; a picture can still be dragged out.
  const room = shapeRoom(shapeOf(state.backdrop?.bgShape, state.backdrop?.kind), width, height);
  const rects = cellRects(pickLayout(state.layoutId, count), room.w, room.h, state.gap * k, state.margin * k).map((r) => ({ ...r, x: r.x + room.x, y: r.y + room.y }));
  return {
    rects: rects.map((r, i) => placeRect(r, state.cells[i], width, height)),
    radius: state.radius * k,
    order: drawOrder(rects.map((_, i) => state.cells[i])),
  };
}

/**
 * The whole collage at any size. Every measure is relative to `width`, so the on-screen preview and the
 * full-size export (`renderCollage`) are the same picture.
 */
export function CollageScene({ images, width, height, state }: SceneProps) {
  const { rects, radius, order } = collageGeometry(images.length, width, height, state);
  const { current: index = 0, kind = 'color', ...backdrop } = state.backdrop ?? {};
  const behind = images[index] ?? images.find((i) => i !== null) ?? null;
  return (
    <Group>
      {state.matte ? <SkRect x={0} y={0} width={width} height={height} color={state.matte} /> : null}
      <Backdrop
        {...backdrop}
        kind={kind}
        color={state.background}
        current={
          behind
            ? { image: behind, w: behind.width(), h: behind.height(), transform: (x, y, s) => [{ translateX: x }, { translateY: y }, { scale: s }] }
            : null
        }
        width={width}
        height={height}
        span={Math.max(width, height)}
      />
      {order.map((i) => {
        const r = rects[i];
        const image = images[i];
        if (r.w <= 0 || r.h <= 0) return null;
        const r2 = Math.min(radius, r.w / 2, r.h / 2);
        const bounds = photoShapeBounds(state.photoShape, r);
        const mask = Skia.Path.MakeFromSVGString(photoShapePath(state.photoShape, r, r2));
        if (!mask) throw new Error(`Could not create ${state.photoShape} collage mask`);
        if (!image) return <Path key={i} path={mask} color="rgba(147,164,172,0.35)" />;
        const iw = image.width();
        const ih = image.height();
        const view = state.cells[i] ?? { zoom: 1, panX: 0, panY: 0 };
        const { s, dx, dy } = fitLayout({ ow: iw, oh: ih, width: bounds.w, height: bounds.h, pad: 0, fit: 'contain', ...view });
        return (
          <Group key={i} clip={mask}>
            <Group transform={[{ translateX: bounds.x + dx }, { translateY: bounds.y + dy }, { scale: s }]}>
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
  await loadArtFor({ bgPhoto: state.backdrop?.bgPhoto });
  const img = await drawImage(<CollageScene images={images} width={width} height={height} state={state} />, { width, height });
  if (!img) throw new Error('Rendering failed');
  return img;
}
