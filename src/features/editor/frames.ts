/**
 * Twenty border styles drawn in the border band (the strip between the edge of the
 * picture and the photo). Plain data, no Skia: each style is a list of SVG paths,
 * and every measurement is a fraction of the border width `t`, so the preview and
 * the full-size export look the same. The art is original to EZMorph.
 */
import { THEMED_FRAMES } from './themedFrames.ts';

export type FrameShape = {
  /** SVG path data. */
  d: string;
  mode: 'stroke' | 'fill';
  /** Line width for strokes, in output pixels. */
  width?: number;
  /** Dash length and gap, in output pixels. */
  dash?: [number, number];
  alpha?: number;
  /** A themed border brings its own colors; unset uses the chosen style color. */
  color?: string;
};

type Geo = { W: number; H: number; t: number };
type Edge = { x0: number; y0: number; x1: number; y1: number };

const f = (n: number) => n.toFixed(2);

const rectD = (x: number, y: number, w: number, h: number, r = 0, ccw = false): string => {
  const [x1, y1] = [x + w, y + h];
  if (ccw) return `M${f(x)} ${f(y)}V${f(y1)}H${f(x1)}V${f(y)}Z`;
  if (r <= 0) return `M${f(x)} ${f(y)}H${f(x1)}V${f(y1)}H${f(x)}Z`;
  const a = (px: number, py: number) => `A${f(r)} ${f(r)} 0 0 1 ${f(px)} ${f(py)}`;
  return (
    `M${f(x + r)} ${f(y)}H${f(x1 - r)}${a(x1, y + r)}V${f(y1 - r)}${a(x1 - r, y1)}` +
    `H${f(x + r)}${a(x, y1 - r)}V${f(y + r)}${a(x + r, y)}Z`
  );
};

const circleD = (cx: number, cy: number, r: number, ccw = false): string => {
  const sweep = ccw ? 0 : 1;
  return `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 ${sweep} ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 ${sweep} ${f(cx - r)} ${f(cy)}Z`;
};

const polyD = (pts: [number, number][], close = true): string =>
  `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}${close ? 'Z' : ''}`;

/** The four sides of the rectangle `o` in from the edge, clockwise from the top-left. */
const ring = ({ W, H }: Geo, o: number): Edge[] => [
  { x0: o, y0: o, x1: W - o, y1: o },
  { x0: W - o, y0: o, x1: W - o, y1: H - o },
  { x0: W - o, y0: H - o, x1: o, y1: H - o },
  { x0: o, y0: H - o, x1: o, y1: o },
];

const lengthOf = (e: Edge) => Math.hypot(e.x1 - e.x0, e.y1 - e.y0);
const segments = (e: Edge, step: number) => Math.max(1, Math.round(lengthOf(e) / step));

/** Evenly spaced points along the edges, each side starting at its first corner. */
function pointsAlong(edges: Edge[], step: number): { x: number; y: number }[] {
  return edges.flatMap((e) => {
    const n = segments(e, step);
    return Array.from({ length: n }, (_, i) => ({
      x: e.x0 + ((e.x1 - e.x0) * i) / n,
      y: e.y0 + ((e.y1 - e.y0) * i) / n,
    }));
  });
}

/** A solid border band (the whole strip) as one path, with room to cut holes using reversed shapes. */
const band = ({ W, H, t }: Geo) => rectD(0, 0, W, H) + rectD(t, t, W - 2 * t, H - 2 * t, 0, true);

const stroke = (d: string, width: number, extra: Partial<FrameShape> = {}): FrameShape => ({ d, mode: 'stroke', width, ...extra });
const fill = (d: string, extra: Partial<FrameShape> = {}): FrameShape => ({ d, mode: 'fill', ...extra });

/** A rectangle outline `o` in from the edge. */
const outline = (g: Geo, o: number, width: number, r = 0, extra: Partial<FrameShape> = {}) =>
  stroke(rectD(o, o, g.W - 2 * o, g.H - 2 * o, r), width, extra);

const rotated = (cx: number, cy: number, w: number, h: number, deg: number): [number, number][] => {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as const).map(
    ([x, y]) => [cx + x * c - y * s, cy + x * s + y * c] as [number, number],
  );
};

type Style = { id: string; name: string; shapes: (g: Geo) => FrameShape[] };

export const FRAME_STYLES: Style[] = [
  { id: 'hairline', name: 'Hairline', shapes: (g) => [outline(g, g.t * 0.5, g.t * 0.05)] },
  {
    id: 'double',
    name: 'Double line',
    shapes: (g) => [outline(g, g.t * 0.25, g.t * 0.05), outline(g, g.t * 0.7, g.t * 0.05)],
  },
  {
    id: 'triple',
    name: 'Triple rule',
    shapes: (g) => [outline(g, g.t * 0.2, g.t * 0.07), outline(g, g.t * 0.5, g.t * 0.035), outline(g, g.t * 0.8, g.t * 0.07)],
  },
  {
    id: 'dashed',
    name: 'Dashed',
    shapes: (g) => [outline(g, g.t * 0.5, g.t * 0.08, 0, { dash: [g.t * 0.35, g.t * 0.22] })],
  },
  {
    id: 'dotted',
    name: 'Dotted',
    shapes: (g) => [fill(pointsAlong(ring(g, g.t * 0.5), g.t * 0.2).map((p) => circleD(p.x, p.y, g.t * 0.05)).join(''))],
  },
  {
    id: 'brackets',
    name: 'Corner brackets',
    shapes: (g) => {
      const [o, k] = [g.t * 0.35, g.t * 1.8];
      const [r, b] = [g.W - o, g.H - o];
      return [
        stroke(
          polyD([[o, o + k], [o, o], [o + k, o]], false) +
            polyD([[r - k, o], [r, o], [r, o + k]], false) +
            polyD([[r, b - k], [r, b], [r - k, b]], false) +
            polyD([[o + k, b], [o, b], [o, b - k]], false),
          g.t * 0.1,
        ),
      ];
    },
  },
  {
    id: 'ticks',
    name: 'Corner ticks',
    shapes: (g) => {
      const [a, b] = [g.t * 0.2, g.t * 0.8];
      const [r, d] = [g.W, g.H];
      return [
        outline(g, g.t * 0.5, g.t * 0.04),
        stroke(
          polyD([[a, b], [b, a]], false) +
            polyD([[r - b, a], [r - a, b]], false) +
            polyD([[r - a, d - b], [r - b, d - a]], false) +
            polyD([[b, d - a], [a, d - b]], false),
          g.t * 0.08,
        ),
      ];
    },
  },
  {
    id: 'film',
    name: 'Film strip',
    shapes: (g) => {
      const [w, h] = [g.t * 0.3, g.t * 0.22];
      const edges = ring(g, g.t * 0.5);
      const holes = pointsAlong([edges[0], edges[2]], g.t * 0.6)
        .filter((p) => p.x > g.t * 1.2 && p.x < g.W - g.t * 1.2)
        .map((p) => rectD(p.x - w / 2, p.y - h / 2, w, h, h * 0.3))
        .join('');
      return [
        outline(g, g.t * 0.08, g.t * 0.04),
        fill(holes),
        stroke(polyD([[g.t * 0.5, g.t * 0.5], [g.t * 0.5, g.H - g.t * 0.5]], false) + polyD([[g.W - g.t * 0.5, g.t * 0.5], [g.W - g.t * 0.5, g.H - g.t * 0.5]], false), g.t * 0.1),
      ];
    },
  },
  {
    id: 'stamp',
    name: 'Stamp edge',
    shapes: (g) => {
      const holes = pointsAlong(ring(g, 0), g.t * 0.5).map((p) => circleD(p.x, p.y, g.t * 0.2, true));
      return [fill(band(g) + holes.join(''))];
    },
  },
  {
    id: 'ticket',
    name: 'Ticket notch',
    shapes: (g) => {
      const mid = [[g.W / 2, 0], [g.W, g.H / 2], [g.W / 2, g.H], [0, g.H / 2]] as const;
      const corners = [[0, 0], [g.W, 0], [g.W, g.H], [0, g.H]] as const;
      const holes = [...mid.map(([x, y]) => circleD(x, y, g.t * 0.45, true)), ...corners.map(([x, y]) => circleD(x, y, g.t * 0.4, true))];
      return [fill(band(g) + holes.join(''))];
    },
  },
  {
    id: 'scallop',
    name: 'Scallop',
    shapes: (g) => {
      const d = ring(g, g.t * 0.55)
        .map((e) => {
          const n = segments(e, g.t * 0.8);
          const r = lengthOf(e) / n / 2;
          let path = `M${f(e.x0)} ${f(e.y0)}`;
          for (let i = 1; i <= n; i++) {
            path += `A${f(r)} ${f(r)} 0 0 1 ${f(e.x0 + ((e.x1 - e.x0) * i) / n)} ${f(e.y0 + ((e.y1 - e.y0) * i) / n)}`;
          }
          return path;
        })
        .join('');
      return [stroke(d, g.t * 0.07)];
    },
  },
  {
    id: 'zigzag',
    name: 'Zigzag',
    shapes: (g) => {
      const amp = g.t * 0.22;
      const d = ring(g, g.t * 0.5)
        .map((e) => {
          const n = segments(e, g.t * 0.45) * 2;
          const len = lengthOf(e);
          const [nx, ny] = [(e.y1 - e.y0) / len, -(e.x1 - e.x0) / len];
          const pts: [number, number][] = Array.from({ length: n + 1 }, (_, i) => {
            const o = i === 0 || i === n ? 0 : i % 2 ? amp : -amp;
            return [e.x0 + ((e.x1 - e.x0) * i) / n + nx * o, e.y0 + ((e.y1 - e.y0) * i) / n + ny * o];
          });
          return polyD(pts, false);
        })
        .join('');
      return [stroke(d, g.t * 0.06)];
    },
  },
  {
    id: 'beads',
    name: 'Bead chain',
    shapes: (g) => [fill(pointsAlong(ring(g, g.t * 0.5), g.t * 0.45).map((p) => circleD(p.x, p.y, g.t * 0.17)).join(''))],
  },
  {
    id: 'diamonds',
    name: 'Diamonds',
    shapes: (g) => {
      const r = g.t * 0.2;
      const d = pointsAlong(ring(g, g.t * 0.5), g.t * 0.7)
        .map((p) => polyD([[p.x, p.y - r], [p.x + r, p.y], [p.x, p.y + r], [p.x - r, p.y]]))
        .join('');
      return [fill(d), outline(g, g.t * 0.5, g.t * 0.025, 0, { alpha: 0.7 })];
    },
  },
  {
    id: 'stitches',
    name: 'Stitches',
    shapes: (g) => [
      outline(g, g.t * 0.35, g.t * 0.06, 0, { dash: [g.t * 0.22, g.t * 0.16] }),
      outline(g, g.t * 0.7, g.t * 0.035),
    ],
  },
  {
    id: 'notched',
    name: 'Notched corners',
    shapes: (g) => {
      const [a, b, c, d, k] = [g.t * 0.5, g.W - g.t * 0.5, g.t * 0.5, g.H - g.t * 0.5, g.t * 1.2];
      return [
        stroke(polyD([[a + k, c], [b - k, c], [b, c + k], [b, d - k], [b - k, d], [a + k, d], [a, d - k], [a, c + k]]), g.t * 0.07),
      ];
    },
  },
  {
    id: 'tape',
    name: 'Tape corners',
    shapes: (g) => {
      const [o, w, h] = [g.t * 0.55, g.t * 2.6, g.t * 0.75];
      return [
        fill(
          polyD(rotated(o, o, w, h, -45)) +
            polyD(rotated(g.W - o, o, w, h, 45)) +
            polyD(rotated(g.W - o, g.H - o, w, h, -45)) +
            polyD(rotated(o, g.H - o, w, h, 45)),
          { alpha: 0.9 },
        ),
      ];
    },
  },
  {
    id: 'ribbon',
    name: 'Ribbon bars',
    shapes: (g) => [outline(g, g.t * 0.3, g.t * 0.3), outline(g, g.t * 0.8, g.t * 0.06)],
  },
  {
    id: 'soft',
    name: 'Soft double',
    shapes: (g) => [outline(g, g.t * 0.3, g.t * 0.06, g.t * 1.4), outline(g, g.t * 0.7, g.t * 0.06, g.t * 1)],
  },
  {
    id: 'sunburst',
    name: 'Sunburst corners',
    shapes: (g) => {
      const rays = (cx: number, cy: number, sx: number, sy: number) =>
        Array.from({ length: 7 }, (_, i) => {
          const a = (Math.PI / 2) * ((i + 0.5) / 7);
          return polyD([[cx, cy], [cx + sx * Math.cos(a) * g.t * 2, cy + sy * Math.sin(a) * g.t * 2]], false);
        }).join('');
      return [stroke(rays(0, 0, 1, 1) + rays(g.W, 0, -1, 1) + rays(g.W, g.H, -1, -1) + rays(0, g.H, 1, -1), g.t * 0.05)];
    },
  },
];

/** The shapes for a style on a `width` × `height` picture with a border `pad` pixels wide. Nothing for 'none', an unknown id or no border. */
export function frameShapes(id: string, width: number, height: number, pad: number): FrameShape[] {
  const style = FRAME_STYLES.find((s) => s.id === id) ?? THEMED_FRAMES.find((s) => s.id === id);
  return style && pad > 0 ? style.shapes({ W: width, H: height, t: pad }) : [];
}
