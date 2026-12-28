/**
 * How the borders made of pictures are laid along the canvas or a background shape's outline. A picture is bent along
 * the outline as one strip of triangles, so there are no seams in a curve, and sides meet at a slant in every corner.
 * Pure, so it can be tested.
 */
import { shapeBox, type BgShapeId } from '../background/shape.ts';
import { trackFor, type Track, type TrackColumn } from '../background/shapeTrack.ts';
import { ART_FRAMES, type ArtFrame, type FrameArtId } from './artFrames.ts';

type Point = { x: number; y: number };

export type Strip = {
  art: FrameArtId;
  points: Point[];
  /** Where in the picture each point is, as shares of its width and height. */
  across: Point[];
  indices: number[];
  /** 0.8..1: boards that face away from the light at the top left are darker. */
  light: number;
  solid: boolean;
  mirror: boolean;
};

/** A picture lying on the border, centred on (x, y). */
export type Stamp = Point & { art: FrameArtId; w: number; h: number; turn: number };

export type LaidFrame = {
  /** The border itself. On a shape, `outline` keeps everything inside it. */
  band: string;
  outline: string;
  base?: string;
  surface?: { art: FrameArtId; size: number };
  rim?: { d: string; color: string; width: number };
  strips: Strip[];
  joints: string;
  nails: Point[];
  stamps: Stamp[];
};

const f = (n: number) => n.toFixed(2);
const poly = (...p: number[][]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

type Path = Pick<Track, 'length' | 'corners' | 'at' | 'columns' | 'room'> & { band: string; inner: string; outline: string };

/** The canvas's own edge as a track. */
function canvasPath(W: number, H: number, t: number, lip: number): Path {
  const sides = [
    { from: 0, len: W, x: 0, y: 0, dx: 1, dy: 0 },
    { from: W, len: H, x: W, y: 0, dx: 0, dy: 1 },
    { from: W + H, len: W, x: W, y: H, dx: -1, dy: 0 },
    { from: 2 * W + H, len: H, x: 0, y: H, dx: 0, dy: -1 },
  ];
  const length = 2 * (W + H);
  const column = (side: (typeof sides)[number], s: number, u: number): TrackColumn => ({ u, x: side.x + side.dx * s, y: side.y + side.dy * s, nx: -side.dy, ny: side.dx, max: Math.min(s, side.len - s) });
  const find = (u: number) => {
    const w = ((u % length) + length) % length;
    const side = [...sides].reverse().find((s) => w >= s.from - 1e-6) ?? sides[0];
    return { side, s: Math.max(0, w - side.from) };
  };
  const inner = poly([t, t], [t, H - t - lip], [W - t, H - t - lip], [W - t, t]);
  return {
    length,
    corners: sides.map((s) => s.from),
    at: (u, depth) => {
      const { side, s } = find(u);
      const c = column(side, s, u);
      const d = Math.min(depth, c.max);
      return { x: c.x + c.nx * d, y: c.y + c.ny * d, turn: (Math.atan2(c.nx, -c.ny) * 180) / Math.PI };
    },
    columns: (u0, u1, depth) => {
      const made: TrackColumn[] = [];
      for (let lap = -1; lap <= 1; lap++) {
        for (const side of sides) {
          const from = side.from + lap * length;
          const [a, b] = [Math.max(u0, from) - from, Math.min(u1, from + side.len) - from];
          if (b - a < 1e-6) continue;
          for (const s of [a, depth, side.len - depth, b]) if (s >= a && s <= b) made.push(column(side, s, from + s));
        }
      }
      return made.sort((p, q) => p.u - q.u);
    },
    room: (_, depth) => depth,
    band: poly([0, 0], [W, 0], [W, H], [0, H]) + inner,
    inner,
    outline: '',
  };
}

function shapePath(track: Track, t: number): Path {
  const { length, corners, at, columns, room } = track;
  return { length, corners: [...corners].sort((a, b) => a - b), at, columns, room, band: track.band(t), inner: track.line(t), outline: track.line(0) };
}

/** Rows of points across a strip: enough for a picture to follow a slanted corner. */
const ROWS = 4;

function lay(path: Path, art: FrameArtId, u0: number, u1: number, depth: number, along: (u: number) => number, more: Partial<Strip> = {}, square = false): Strip {
  const strip: Strip = { art, points: [], across: [], indices: [], light: 1, solid: false, mirror: false, ...more };
  // A strip that fills the band goes a little past it, and the band's own smooth edge trims it.
  const deep = strip.solid ? depth * 1.02 : depth;
  const columns = path.columns(u0, u1, deep);
  columns.forEach((c, i) => {
    for (let r = 0; r <= ROWS; r++) {
      const d = square ? (deep * r) / ROWS : Math.min((deep * r) / ROWS, c.max);
      strip.points.push({ x: c.x + c.nx * d, y: c.y + c.ny * d });
      strip.across.push({ x: along(c.u), y: d / depth });
      if (i > 0 && r > 0) {
        const n = i * (ROWS + 1) + r;
        const m = n - ROWS - 1;
        strip.indices.push(m - 1, n - 1, n, m - 1, n, m);
      }
    }
  });
  return strip;
}

const lightAt = (angle: number) => 0.9 + 0.1 * Math.cos(((angle + 20) * Math.PI) / 180);

function build(style: ArtFrame, W: number, H: number, t: number, shape: BgShapeId): LaidFrame {
  const track = trackFor(shape, W, H);
  const box = shapeBox(shape, W, H);
  const onShape = !!track && box.w > 0;
  const path = track && onShape ? shapePath(track, t) : canvasPath(W, H, t, style.taped ? t * 0.7 : 0);
  const made: LaidFrame = { band: path.band, outline: path.outline, base: style.base, strips: [], joints: '', nails: [], stamps: [] };
  const sides = path.corners.map((c, i) => ({ from: c, to: i + 1 < path.corners.length ? path.corners[i + 1] : path.corners[0] + path.length }));
  const spots = path.corners.map((c) => path.at(c, 0));
  const best = (score: (p: Point) => number) => spots.reduce((b, p, i) => (score(p) > score(spots[b]) + 1e-6 ? i : b), 0);

  /** Stretches of the outline where something else is drawn in place of the strip. */
  const taken: { from: number; to: number }[] = [];
  const arms: Strip[] = [];
  for (const arm of style.arms ?? []) {
    const two = [best((p) => p.x - p.y), best((p) => p.y - p.x)];
    sides.forEach((side, i) => {
      const len = side.to - side.from;
      const long = Math.min(arm.long * t, len * arm.share);
      const ways: [number, 1 | -1][] = [];
      if (arm.from === 'middles') ways.push([(side.from + side.to) / 2, 1], [(side.from + side.to) / 2, -1]);
      else {
        if (arm.from === 'corners' || two.includes(i)) ways.push([side.from, 1]);
        if (arm.from === 'corners' || two.includes((i + 1) % sides.length)) ways.push([side.to, -1]);
      }
      for (const [u, way] of ways) {
        const [u0, u1] = way > 0 ? [u, u + long] : [u - long, u];
        arms.push(lay(path, arm.art, u0, u1, arm.deep * t, (v) => Math.min(0.9999, Math.abs(v - u) / long)));
        if (arm.instead) taken.push({ from: u0, to: u1 });
      }
    });
  }

  if (style.vine) {
    const i = best((p) => p.x + p.y);
    const c = path.corners[i];
    const smooth = path.room(c, t / 2) < 1;
    const before = sides[(i + sides.length - 1) % sides.length];
    const runs = [
      { way: -1, long: (before.to - before.from) * (smooth ? 1.5 : 0.8) },
      { way: 1, long: (sides[i].to - sides[i].from) * 0.3 },
    ];
    for (const { way, long } of runs) {
      const count = Math.max(1, Math.round((long - t * 0.6) / (style.vine.long * t)));
      const body = long - t * 0.6;
      const [u0, u1] = way > 0 ? [c, c + body] : [c - body, c];
      arms.push(lay(path, style.vine.art, u0, u1, t, (u) => (Math.abs(u - c) / body) * count));
      const tip = path.at(c + way * (body + t * 0.42), t / 2);
      made.stamps.push({ art: style.vine.end, x: tip.x, y: tip.y, w: t, h: t, turn: tip.turn - 180 + (way < 0 ? 180 : 0) });
      taken.push({ from: way > 0 ? c : c - long - t * 0.3, to: way > 0 ? c + long + t * 0.3 : c });
    }
    const root = path.at(c + path.room(c, t / 2), t / 2);
    made.stamps.push({ art: style.vine.root, x: root.x, y: root.y, w: t, h: t, turn: 0 });
  }

  const { strip } = style;
  if (strip) {
    const nailed = style.nailed && !onShape;
    sides.forEach((side, i) => {
      const depth = (strip.deep ?? 1) * t;
      let along = (u: number) => u / (strip.long * t) + i * 0.27;
      if (strip.motif) {
        // A whole number of flowers from corner to corner, with one on each corner.
        const inset = path.room(side.from, strip.motif.depth * t);
        const run = Math.max(1, side.to - side.from - 2 * inset);
        const count = Math.max(1, Math.round((run / (strip.long * t)) * strip.motif.count)) / strip.motif.count;
        along = (u) => ((u - side.from - inset) / run) * count;
      }
      // Nailed boards: the top and bottom run the whole way and the sides stand between them.
      const upright = nailed && i % 2 === 1;
      let free = [upright ? { from: side.from + t, to: side.to - t } : side];
      for (const cut of taken) {
        for (const lap of [-path.length, 0, path.length]) {
          const [a, b] = [cut.from + lap, cut.to + lap];
          free = free.flatMap((r) => (b <= r.from || a >= r.to ? [r] : [{ from: r.from, to: a }, { from: b, to: r.to }].filter((x) => x.to - x.from > 0.5)));
        }
      }
      const angle = path.at((side.from + side.to) / 2, 0).turn - 180;
      for (const r of free) {
        made.strips.push(lay(path, strip.art, r.from, r.to, depth, along, { solid: !!strip.solid, mirror: !!strip.grain, light: strip.grain ? lightAt(angle) : 1 }, nailed));
      }
    });
    if (strip.grain) {
      const line = (a: Point, b: Point) => `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`;
      if (nailed) {
        made.joints = [t, H - t].map((y) => line({ x: 0, y }, { x: t, y }) + line({ x: W - t, y }, { x: W, y })).join('');
        const [a, b] = [t * 0.28, t * 0.72];
        made.nails = [a, b, W - a, W - b].flatMap((x) => [a, b, H - a, H - b].map((y) => ({ x, y })));
      } else {
        made.joints = path.corners.map((c) => line(path.at(c, 0), path.at(c + path.room(c, t), t))).join('');
        if (style.nailed) {
          made.nails = path.corners.flatMap((c) => {
            const gap = path.room(c, t * 0.72) + t * 0.32;
            return [-gap, gap].flatMap((u) => [0.28, 0.72].map((depth) => path.at(c + u, t * depth))).map(({ x, y }) => ({ x, y }));
          });
        }
      }
    }
  }
  made.strips.push(...arms);

  if (style.stud) {
    const { art, size, depth } = style.stud;
    for (const c of path.corners) {
      const p = path.at(c + path.room(c, depth * t), depth * t);
      made.stamps.push({ art, x: p.x, y: p.y, w: size * t, h: size * t, turn: 0 });
    }
    // And in every dent (a star's, a heart's), where the pattern would be drawn out round the bend.
    const columns = path.columns(0, path.length, t);
    for (let i = 0; i < columns.length; i++) {
      let j = i;
      while (j + 1 < columns.length && columns[j + 1].u - columns[i].u < 1e-3) j++;
      const [a, b] = [columns[i], columns[j]];
      if (a.nx * b.ny - a.ny * b.nx < -0.3) {
        const long = Math.hypot(a.nx + b.nx, a.ny + b.ny);
        const d = (depth * t) / long;
        made.stamps.push({ art, x: a.x + (a.nx + b.nx) * d, y: a.y + (a.ny + b.ny) * d, w: size * t, h: size * t, turn: 0 });
      }
      i = j;
    }
  }
  if (style.surface) {
    // Without a size of its own the picture covers the canvas once; it is 4:5.
    made.surface = { art: style.surface.art, size: style.surface.size ? style.surface.size * t : Math.max(W, H * 0.8) };
    made.rim = { d: path.inner, color: style.surface.rim, width: t * 0.035 };
  }
  if (style.taped) {
    const top = onShape ? spots.reduce((a, p) => (p.y < a.y ? p : a)) : null;
    // Across a pointed top the tape goes lower, where there is something to stick to.
    const pointed = shape === 'triangle' || shape === 'star';
    const w = Math.min(7.5 * t, (onShape ? box.w : W) * 0.86, pointed ? 4 * t : Infinity);
    made.stamps.push({ art: style.taped, x: pointed && top ? top.x : box.x + box.w / 2, y: box.y + (pointed ? 1.5 : 0.52) * t + (shape === 'heart' ? box.h * 0.12 : 0), w, h: w / 5, turn: -1.6 });
  }
  return made;
}

const recent = new Map<string, LaidFrame>();

/** The border `pad` pixels wide. The last few are kept, because the picture is drawn many times while something else changes. */
export function artFrame(id: string, width: number, height: number, pad: number, shape: BgShapeId): LaidFrame | null {
  const style = ART_FRAMES.find((s) => s.id === id);
  if (!style || pad <= 0) return null;
  const key = `${id} ${width} ${height} ${pad} ${shape}`;
  let made = recent.get(key);
  if (!made) {
    made = build(style, width, height, pad, shape);
    if (recent.size > 8) recent.clear();
    recent.set(key, made);
  }
  return made;
}
