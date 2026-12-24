import type { Rect } from './layouts';

export const PHOTO_SHAPES = [
  { id: 'square', label: 'Square' },
  { id: 'rectangle', label: 'Rectangle' },
  { id: 'circle', label: 'Circle' },
  { id: 'oval', label: 'Oval' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
  { id: 'octagon', label: 'Octagon' },
  { id: 'hexagon', label: 'Hexagon' },
] as const;

export type PhotoShapeId = (typeof PHOTO_SHAPES)[number]['id'];

/** Non-rectangular, non-oval silhouettes stay proportional inside a non-square collage cell. */
export function photoShapeBounds(shape: PhotoShapeId, cell: Rect): Rect {
  if (shape === 'rectangle' || shape === 'oval') return cell;
  const side = Math.min(cell.w, cell.h);
  return { x: cell.x + (cell.w - side) / 2, y: cell.y + (cell.h - side) / 2, w: side, h: side };
}

const n = (value: number) => Number(value.toFixed(2)).toString();
const point = (r: Rect, x: number, y: number) => `${n(r.x + (x / 100) * r.w)} ${n(r.y + (y / 100) * r.h)}`;

function polygonPath(r: Rect, points: [number, number][]): string {
  return `M${point(r, points[0][0], points[0][1])}${points.slice(1).map(([x, y]) => `L${point(r, x, y)}`).join('')}Z`;
}

function ellipsePath(r: Rect): string {
  const rx = r.w / 2;
  const ry = r.h / 2;
  const cx = r.x + rx;
  const cy = r.y + ry;
  return `M${n(cx - rx)} ${n(cy)}A${n(rx)} ${n(ry)} 0 1 1 ${n(cx + rx)} ${n(cy)}A${n(rx)} ${n(ry)} 0 1 1 ${n(cx - rx)} ${n(cy)}Z`;
}

function rectanglePath(r: Rect, radius: number): string {
  const rr = Math.min(Math.max(0, radius), r.w / 2, r.h / 2);
  if (!rr) return polygonPath(r, [[0, 0], [100, 0], [100, 100], [0, 100]]);
  const x = r.x;
  const y = r.y;
  const right = x + r.w;
  const bottom = y + r.h;
  return (
    `M${n(x + rr)} ${n(y)}H${n(right - rr)}A${n(rr)} ${n(rr)} 0 0 1 ${n(right)} ${n(y + rr)}` +
    `V${n(bottom - rr)}A${n(rr)} ${n(rr)} 0 0 1 ${n(right - rr)} ${n(bottom)}` +
    `H${n(x + rr)}A${n(rr)} ${n(rr)} 0 0 1 ${n(x)} ${n(bottom - rr)}` +
    `V${n(y + rr)}A${n(rr)} ${n(rr)} 0 0 1 ${n(x + rr)} ${n(y)}Z`
  );
}

function starPoints(): [number, number][] {
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? 48 : 20;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)];
  });
}

/** SVG path data for a cell mask. The rounded rectangle radius only applies to Rectangle. */
export function photoShapePath(shape: PhotoShapeId, cell: Rect, radius = 0): string {
  const r = photoShapeBounds(shape, cell);
  switch (shape) {
    case 'rectangle':
      return rectanglePath(r, radius);
    case 'square':
      return rectanglePath(r, 0);
    case 'circle':
    case 'oval':
      return ellipsePath(r);
    case 'triangle':
      return polygonPath(r, [[50, 2], [98, 98], [2, 98]]);
    case 'star':
      return polygonPath(r, starPoints());
    case 'heart':
      return (
        `M${point(r, 50, 20)}C${point(r, 46, 12)} ${point(r, 39, 6)} ${point(r, 29, 6)}` +
        `C${point(r, 15, 6)} ${point(r, 4, 16)} ${point(r, 4, 31)}` +
        `C${point(r, 4, 50)} ${point(r, 20, 68)} ${point(r, 50, 90)}` +
        `C${point(r, 80, 68)} ${point(r, 96, 50)} ${point(r, 96, 31)}` +
        `C${point(r, 96, 16)} ${point(r, 85, 6)} ${point(r, 71, 6)}` +
        `C${point(r, 61, 6)} ${point(r, 54, 12)} ${point(r, 50, 20)}Z`
      );
    case 'octagon':
      return polygonPath(r, [[30, 0], [70, 0], [100, 30], [100, 70], [70, 100], [30, 100], [0, 70], [0, 30]]);
    case 'hexagon':
      return polygonPath(r, [[25, 0], [75, 0], [100, 50], [75, 100], [25, 100], [0, 50]]);
  }
}
