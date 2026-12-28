/**
 * A background shape's outline as a track that borders run along: points at any depth inside it, evenly spaced spots
 * with the way to the middle, and its corners. Pure maths. Everything is worked out once on a 1000-unit square and then
 * scaled, so a border is the same picture in the preview and the export.
 */
import { photoShapePath } from '../collage/photoShapes.ts';
import { shapeBox, type BgShapeId } from './shape.ts';

type Point = { x: number; y: number };
/** `u` is the distance along the outline, (nx, ny) points inward, `max` is how deep it can go before meeting another side. */
type Sample = Point & { u: number; nx: number; ny: number; max: number };
type Outline = { samples: Sample[]; length: number; corners: number[] };

/** A place on a border: `turn` is the angle that points an upright drawing at the middle of the shape. */
export type TrackSpot = Point & { turn: number };

/** A place on the outline: (nx, ny) points inward and `max` is how deep it can go before meeting another side. */
export type TrackColumn = Point & { u: number; nx: number; ny: number; max: number };

const UNIT = 1000;
const SAMPLES = 720;
/** A bend sharper than this (in radians) is a corner. */
const SHARP = 0.45;

const f = (n: number) => n.toFixed(2);

/** The outline as points, clockwise on screen. */
function flatten(shape: Exclude<BgShapeId, 'full'>): Point[] {
  if (shape === 'circle') {
    return Array.from({ length: 360 }, (_, i) => {
      const a = (i * Math.PI) / 180 - Math.PI / 2;
      return { x: UNIT / 2 + (UNIT / 2) * Math.cos(a), y: UNIT / 2 + (UNIT / 2) * Math.sin(a) };
    });
  }
  const pts: Point[] = [];
  for (const [, op, args] of photoShapePath(shape, { x: 0, y: 0, w: UNIT, h: UNIT }).matchAll(/([MLC])([^MLCZ]*)/g)) {
    const v = args.trim().split(/[\s,]+/).map(Number);
    if (op !== 'C') pts.push({ x: v[0], y: v[1] });
    else {
      const a = pts[pts.length - 1];
      for (let i = 1; i <= 40; i++) {
        const [t, s] = [i / 40, 1 - i / 40];
        const mix = (p0: number, p1: number, p2: number, p3: number) => s * s * s * p0 + 3 * s * s * t * p1 + 3 * s * t * t * p2 + t * t * t * p3;
        pts.push({ x: mix(a.x, v[0], v[2], v[4]), y: mix(a.y, v[1], v[3], v[5]) });
      }
    }
  }
  const last = pts[pts.length - 1];
  if (Math.hypot(last.x - pts[0].x, last.y - pts[0].y) < 0.01) pts.pop();
  const area = pts.reduce((sum, p, i) => sum + p.x * pts[(i + 1) % pts.length].y - pts[(i + 1) % pts.length].x * p.y, 0);
  return area < 0 ? pts.reverse() : pts;
}

function measure(shape: Exclude<BgShapeId, 'full'>): Outline {
  const pts = flatten(shape);
  const edges = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    return { a, len, dx: (b.x - a.x) / len, dy: (b.y - a.y) / len };
  });
  const length = edges.reduce((sum, e) => sum + e.len, 0);
  const samples: Sample[] = [];
  const corners: number[] = [];
  let u = 0;
  edges.forEach((e, i) => {
    const before = edges[(i + edges.length - 1) % edges.length];
    const bend = Math.atan2(before.dx * e.dy - before.dy * e.dx, before.dx * e.dx + before.dy * e.dy);
    const push = (d: number, nx: number, ny: number) => samples.push({ x: e.a.x + e.dx * d, y: e.a.y + e.dy * d, u: u + d, nx, ny, max: 0 });
    if (bend > SHARP) {
      corners.push(u);
      push(0, -before.dy, before.dx);
    } else if (bend < -SHARP) {
      // A dent: fan out around it, so a border keeps its distance all the way round.
      const from = Math.atan2(before.dx, -before.dy);
      for (let k = 0; k < 10; k++) push(0, Math.cos(from + (bend * k) / 10), Math.sin(from + (bend * k) / 10));
    }
    const steps = Math.max(1, Math.round((e.len / length) * SAMPLES));
    // The way inward turns gradually along a curve, and at once at a corner or dent.
    const after = edges[(i + 1) % edges.length];
    const ahead = Math.atan2(e.dx * after.dy - e.dy * after.dx, e.dx * after.dx + e.dy * after.dy);
    const [from, to] = [Math.abs(bend) > SHARP ? 0 : -bend / 2, Math.abs(ahead) > SHARP ? 0 : ahead / 2];
    const facing = Math.atan2(e.dx, -e.dy);
    for (let k = 0; k < steps; k++) {
      const a = facing + from + ((to - from) * k) / steps;
      push((e.len * k) / steps, Math.cos(a), Math.sin(a));
    }
    u += e.len;
  });
  for (const p of samples) {
    let max = UNIT;
    for (const q of samples) {
      const [dx, dy] = [q.x - p.x, q.y - p.y];
      const far = Math.hypot(dx, dy);
      const inward = p.nx * dx + p.ny * dy;
      // Close by, only a real corner counts: the tiny flat pieces of a curve are not another side.
      if (inward > far * (far < 30 ? 0.1 : 0.012)) max = Math.min(max, (far * far) / (2 * inward));
    }
    p.max = max;
  }
  // A round shape has no corners, and a heart only one: corner drawings then sit at four even places.
  return { samples, length, corners: corners.length >= 3 ? corners : [1, 3, 5, 7].map((k) => (length * k) / 8) };
}

const measured = new Map<string, Outline>();
function outlineOf(shape: Exclude<BgShapeId, 'full'>): Outline {
  let made = measured.get(shape);
  if (!made) measured.set(shape, (made = measure(shape)));
  return made;
}

export type Track = {
  /** The outline's length, and where its corners are along it, in pixels. */
  length: number;
  corners: number[];
  /** The closed line `depth` inside the outline; empty where the shape is too small for it. */
  line: (depth: number, reversed?: boolean) => string;
  /** The strip from the outline to `depth` inside it. */
  band: (depth: number) => string;
  /** Even spots along the line `depth` inside, about `step` apart; `even` makes their number even. */
  spots: (depth: number, step: number, even?: boolean) => TrackSpot[];
  /** The spot `u` along the outline and `depth` in, stopping where another side is as near. */
  at: (u: number, depth: number) => TrackSpot;
  /** The piece of the strip from `u0` to `u1` along the outline, between two depths. */
  piece: (u0: number, u1: number, from: number, to: number) => string;
  /** An open line through depths that change along the way. */
  run: (u0: number, u1: number, depth: (u: number) => number) => string;
  /** Where the outline bends between `u0` and `u1`, with the way inward there: enough to lay a picture along it. */
  columns: (u0: number, u1: number, depth: number) => TrackColumn[];
  /** How far from corner `c` the shape is wide enough for `depth`: where lines that deep from both sides meet. */
  room: (c: number, depth: number) => number;
};

const turnOf = (nx: number, ny: number) => (Math.atan2(nx, -ny) * 180) / Math.PI;

export function trackFor(shape: BgShapeId, width: number, height: number): Track | null {
  if (shape === 'full') return null;
  const { samples, length, corners } = outlineOf(shape);
  const box = shapeBox(shape, width, height);
  const k = box.w / UNIT;
  const out = (p: Point): Point => ({ x: box.x + p.x * k, y: box.y + p.y * k });
  const poly = (pts: Point[], close: boolean) => (pts.length < 2 ? '' : `M${pts.map((p) => `${f(p.x)} ${f(p.y)}`).join('L')}${close ? 'Z' : ''}`);

  const ring = (depth: number): (Point & { nx: number; ny: number })[] => {
    const d = depth / k;
    const pts = samples.filter((s) => s.max >= d - 0.01).map((s) => ({ ...out({ x: s.x + s.nx * d, y: s.y + s.ny * d }), nx: s.nx, ny: s.ny }));
    return pts.length > 8 ? pts : [];
  };

  const at = (u: number, depth: number): TrackSpot => {
    const w = ((((u / k) % length) + length) % length);
    // The last sample at or before `w` (they are in order), so a point on a straight side is exact.
    let [lo, hi] = [0, samples.length - 1];
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].u <= w) lo = mid;
      else hi = mid - 1;
    }
    const s = samples[lo];
    const next = samples[(lo + 1) % samples.length];
    const gap = lo === samples.length - 1 ? length - s.u : next.u - s.u;
    const t = gap > 0 ? (w - s.u) / gap : 0;
    const d = Math.min(depth / k, s.max + (next.max - s.max) * t);
    const p = out({ x: s.x + (next.x - s.x) * t + s.nx * d, y: s.y + (next.y - s.y) * t + s.ny * d });
    return { ...p, turn: turnOf(s.nx, s.ny) };
  };

  /** The points from `u0` to `u1` along the outline, each at its own depth. `whole` leaves out spots too narrow for it. */
  const walk = (u0: number, u1: number, depth: (u: number) => number, whole = false): Point[] => {
    const fits = (max: number, u: number) => !whole || max * k >= depth(u) - 0.01 * k;
    const pts: Point[] = [];
    const end = (u: number) => {
      const [p, foot] = [at(u, depth(u)), at(u, 0)];
      if (fits(Math.hypot(p.x - foot.x, p.y - foot.y) / k, u)) pts.push(p);
    };
    end(u0);
    for (let lap = Math.floor(u0 / (length * k)); lap * length * k < u1; lap++) {
      for (const s of samples) {
        const u = (lap * length + s.u) * k;
        if (u <= u0 || u >= u1 || !fits(s.max, u)) continue;
        const d = Math.min(depth(u) / k, s.max);
        pts.push(out({ x: s.x + s.nx * d, y: s.y + s.ny * d }));
      }
    }
    end(u1);
    return pts;
  };

  const line = (depth: number, reversed = false) => {
    const pts = ring(depth);
    return poly(reversed ? pts.reverse() : pts, true);
  };

  return {
    length: length * k,
    corners: corners.map((c) => c * k),
    line,
    band: (depth) => line(0) + line(depth, true),
    spots: (depth, step, even = false) => {
      const pts = ring(depth);
      if (!pts.length) return [];
      const sizes = pts.map((p, i) => Math.hypot(pts[(i + 1) % pts.length].x - p.x, pts[(i + 1) % pts.length].y - p.y));
      const total = sizes.reduce((a, b) => a + b, 0);
      const count = Math.max(3, even ? 2 * Math.round(total / step / 2) : Math.round(total / step));
      const made: TrackSpot[] = [];
      let [i, gone] = [0, 0];
      for (let n = 0; n < count; n++) {
        const want = (total * n) / count;
        while (i < pts.length - 1 && gone + sizes[i] < want) gone += sizes[i++];
        const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
        const t = sizes[i] > 0 ? Math.min(1, (want - gone) / sizes[i]) : 0;
        made.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, turn: turnOf(a.nx, a.ny) });
      }
      return made;
    },
    at,
    piece: (u0, u1, from, to) => poly([...walk(u0, u1, () => from), ...walk(u0, u1, () => to).reverse()], true),
    run: (u0, u1, depth) => poly(walk(u0, u1, depth, true), false),
    columns: (u0, u1, depth) => {
      const size = length * k;
      const end = (u: number): TrackColumn => {
        const [p, foot] = [at(u, depth), at(u, 0)];
        const a = (foot.turn * Math.PI) / 180;
        return { x: foot.x, y: foot.y, u, nx: Math.sin(a), ny: -Math.cos(a), max: Math.hypot(p.x - foot.x, p.y - foot.y) };
      };
      const made = [end(u0)];
      for (let lap = Math.floor(u0 / size); lap * size < u1; lap++) {
        samples.forEach((s, i) => {
          const u = lap * size + s.u * k;
          if (u <= u0 + 1e-6 || u >= u1 - 1e-6) return;
          const last = made[made.length - 1];
          const next = samples[(i + 1) % samples.length];
          // A straight stretch needs only its ends. Near a corner every one counts, because the depth changes there.
          const near = s.max * k < depth || last.max < depth || next.max * k < depth;
          if (near || last.nx * next.nx + last.ny * next.ny < 0.9992) made.push({ ...out(s), u, nx: s.nx, ny: s.ny, max: s.max * k });
        });
      }
      // Just short of the end, so a corner there keeps this side's way inward.
      made.push({ ...end(u1 - 1e-3), u: u1 });
      return made;
    },
    room: (c, depth) => {
      const step = depth / 12;
      for (let u = 0; u < depth * 8; u += step) {
        const [p, foot] = [at(c + u, depth), at(c + u, 0)];
        if (Math.hypot(p.x - foot.x, p.y - foot.y) >= depth * 0.99) return u;
      }
      return 0;
    },
  };
}
