import { Group, Image as SkiaImage, Rect, rect, rrect, type SkImage } from '@shopify/react-native-skia';

import { cellRects, coverRect, type CollageLayout } from './collage';

export type CellView = { zoom: number; panX: number; panY: number };

export type CollageSceneProps = {
  layout: CollageLayout;
  width: number;
  height: number;
  /** One per cell, in order; null draws an empty placeholder. */
  images: (SkImage | null)[];
  views: CellView[];
  /** Space between photos and around the edge, as % of the shorter side (0..12). */
  gap: number;
  margin: number;
  /** Corner radius, as % of each photo's shorter side (0..50). */
  radius: number;
  background: string;
  /** Preview only: outline this cell. Never part of an export. */
  selected?: number | null;
  placeholder: string;
  highlight: string;
};

/**
 * Everything drawn for one collage, at any size. Measurements are relative to the output size, so the
 * on-screen preview and the full-resolution export (`drawAsImage(<CollageScene … />)`) match.
 */
export function CollageScene(p: CollageSceneProps) {
  const short = Math.min(p.width, p.height);
  const rects = cellRects(p.layout, p.width, p.height, (short * p.gap) / 100, (short * p.margin) / 100);
  return (
    <Group>
      <Rect x={0} y={0} width={p.width} height={p.height} color={p.background} />
      {rects.map((r, i) => {
        const radius = (Math.min(r.w, r.h) * p.radius) / 100;
        const img = p.images[i] ?? null;
        const view = p.views[i] ?? { zoom: 1, panX: 0, panY: 0 };
        const clip = rrect(rect(r.x, r.y, r.w, r.h), radius, radius);
        if (!img) {
          return (
            <Group key={i} clip={clip}>
              <Rect x={r.x} y={r.y} width={r.w} height={r.h} color={p.placeholder} />
            </Group>
          );
        }
        const c = coverRect(img.width(), img.height(), r.w, r.h, view.zoom, view.panX, view.panY);
        return (
          <Group key={i} clip={clip}>
            <SkiaImage image={img} x={r.x + c.x} y={r.y + c.y} width={c.w} height={c.h} fit="fill" />
          </Group>
        );
      })}
      {p.selected != null && rects[p.selected] ? (
        <Rect
          x={rects[p.selected].x + 1.5}
          y={rects[p.selected].y + 1.5}
          width={Math.max(1, rects[p.selected].w - 3)}
          height={Math.max(1, rects[p.selected].h - 3)}
          color={p.highlight}
          style="stroke"
          strokeWidth={3}
        />
      ) : null}
    </Group>
  );
}
