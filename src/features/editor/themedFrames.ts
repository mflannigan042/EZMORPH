/**
 * Themed borders: little colored pictures drawn in the border band. Plain data like frames.ts, with
 * every measurement a fraction of the border width `t`, and "random" placement that is the same every
 * time, so the preview and the export match. All the art is original to EZMorph.
 */
import type { Track } from '../background/shapeTrack.ts';
import type { FrameShape } from './frames.ts';

/** `track` is set when the background is a shape: the border then runs along its outline, not around the canvas. */
type Geo = { W: number; H: number; t: number; track?: Track | null };

/** A spot along one side of the border. `turn` points an upright drawing from the edge toward the photo. */
type Spot = { x: number; y: number; i: number; turn: number };

const f = (n: number) => n.toFixed(2);

/** The same number in 0..1 for the same inputs, on every device and at every size. */
const rnd = (i: number, k = 0) => {
  const v = Math.sin(i * 12.9898 + k * 78.233 + 4.1414) * 43758.5453;
  return v - Math.floor(v);
};

/**
 * Places a drawing made in its own units (only M, L, C, Q and Z, all absolute) at (x, y), `s` pixels to
 * the unit, turned `deg` degrees clockwise.
 */
function place(local: string, x: number, y: number, s: number, deg = 0): string {
  const a = (deg * Math.PI) / 180;
  const [c, n] = [Math.cos(a) * s, Math.sin(a) * s];
  return local.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (_, px, py) => `${f(x + Number(px) * c - Number(py) * n)} ${f(y + Number(px) * n + Number(py) * c)}`);
}

const circle = (cx: number, cy: number, r: number): string =>
  `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 1 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 1 ${f(cx - r)} ${f(cy)}Z`;

const box = (x: number, y: number, w: number, h: number) => `M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z`;

/** The whole border band, with the photo's area cut out. */
const band = ({ W, H, t, track }: Geo) => track?.band(t) ?? box(0, 0, W, H) + `M${f(t)} ${f(t)}V${f(H - t)}H${f(W - t)}V${f(t)}Z`;

/** Evenly spaced spots along the middle of the border, `step` border widths apart, corners included. */
function spots({ W, H, t, track }: Geo, step: number): Spot[] {
  // An even number, so colors that take turns meet up where the outline closes.
  if (track) return track.spots(t / 2, t * step, true).map((p, i) => ({ ...p, i }));
  const o = t / 2;
  const sides = [
    { from: [o, o], to: [W - o, o], turn: 180 },
    { from: [W - o, o], to: [W - o, H - o], turn: 270 },
    { from: [W - o, H - o], to: [o, H - o], turn: 0 },
    { from: [o, H - o], to: [o, o], turn: 90 },
  ];
  const all: Spot[] = [];
  for (const { from, to, turn } of sides) {
    const count = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / (t * step)));
    for (let k = 0; k < count; k++) {
      all.push({ x: from[0] + ((to[0] - from[0]) * k) / count, y: from[1] + ((to[1] - from[1]) * k) / count, i: all.length, turn });
    }
  }
  return all;
}

/**
 * Each side as a strip `length` long and `t` deep. `at(u, v, w, h)` is the box `u` along the side and `v`
 * in from the edge. Top and bottom take the corners; the left and right sides fit between them.
 */
function strips({ W, H, t }: Geo) {
  return [
    { length: W, at: (u: number, v: number, w: number, h: number) => box(u, v, w, h) },
    { length: W, at: (u: number, v: number, w: number, h: number) => box(u, H - v - h, w, h) },
    { length: H - 2 * t, at: (u: number, v: number, w: number, h: number) => box(v, t + u, h, w) },
    { length: H - 2 * t, at: (u: number, v: number, w: number, h: number) => box(W - v - h, t + u, h, w) },
  ];
}

/** The point inside corner `c` where lines `depth` in from both its sides meet. */
export const cornerIn = (track: Track, c: number, depth: number) => track.at(c + track.room(c, depth), depth);

/** Boxes `w` long, `gap` apart, along every side, cut off at the side's ends. All sizes in pixels. */
function tiles(g: Geo, v: number, h: number, w: number, gap: number, shift = 0, keep: (k: number, side: number) => boolean = () => true): string {
  let d = '';
  if (g.track) {
    const { length, piece } = g.track;
    // Stretched a little so a whole, even number fits round the outline.
    const count = Math.max(2, 2 * Math.round(length / (w + gap) / 2));
    const k1 = length / count / (w + gap);
    for (let k = 0; k < count; k++) {
      const u = k * (w + gap) * k1 - shift;
      if (keep(k, 0)) d += piece(u, u + w * k1, v, v + h);
    }
    return d;
  }
  strips(g).forEach((side, s) => {
    for (let k = 0, u = -shift; u < side.length - 0.01; k++, u += w + gap) {
      const from = Math.max(0, u);
      const to = Math.min(side.length, u + w);
      if (to - from > 0.01 && keep(k, s)) d += side.at(from, v, to - from, h);
    }
  });
  return d;
}

const paint = (color: string, d: string, extra: Partial<FrameShape> = {}): FrameShape => ({ d, mode: 'fill', color, ...extra });
const line = (color: string, d: string, width: number, extra: Partial<FrameShape> = {}): FrameShape => ({ d, mode: 'stroke', color, width, ...extra });

// The little drawings. Each fits in -1..1 with "up" toward negative y.
const PETAL = 'M0 0C-.55 -.3 -.6 -.95 0 -1C.6 -.95 .55 -.3 0 0Z';
const POINTED_PETAL = 'M0 0C-.28 -.35 -.22 -.75 0 -1C.22 -.75 .28 -.35 0 0Z';
const LEAF = 'M0 -1Q.75 -.2 0 1Q-.75 -.2 0 -1Z';
const HEART = 'M0 .9C-.6 .45 -1 .05 -1 -.35C-1 -.7 -.75 -.9 -.45 -.9C-.25 -.9 -.08 -.75 0 -.6C.08 -.75 .25 -.9 .45 -.9C.75 -.9 1 -.7 1 -.35C1 .05 .6 .45 0 .9Z';
const PINE = 'M0 -1L.45 -.4L.22 -.4L.65 .2L.32 .2L.8 .7L-.8 .7L-.32 .2L-.65 .2L-.22 -.4L-.45 -.4Z';
const TRUNK = 'M-.13 .65L.13 .65L.13 1L-.13 1Z';
const BLADE = 'M-.16 0Q-.05 -.6 .2 -1Q.12 -.5 .16 0Z';
const STAR = 'M0 -1L.24 -.33L.95 -.31L.39 .13L.59 .81L0 .41L-.59 .81L-.39 .13L-.95 -.31L-.24 -.33Z';
const SPARKLE = 'M0 -1Q.12 -.12 1 0Q.12 .12 0 1Q-.12 .12 -1 0Q-.12 -.12 0 -1Z';
// A long-necked plant eater, and a plated one with tail spikes.
const LONGNECK = 'M-1 .35Q-.75 .05 -.45 .05Q-.2 -.3 .15 -.15Q.3 -.3 .45 -.8Q.55 -1 .85 -.9Q1 -.75 .8 -.68L.65 -.66Q.55 -.2 .42 .15Q.4 .35 .32 .45L.34 .85L.14 .85L.1 .5L-.22 .5L-.24 .85L-.44 .85L-.45 .4Q-.7 .35 -1 .35Z';
const PLATED = 'M-1 .2L-.72 .12L-.8 -.14L-.6 .08L-.5 -.2L-.38 0L-.3 -.5L-.08 -.12L.06 -.66L.24 -.14L.46 -.46L.5 .02Q.68 .12 .86 .2Q1 .35 .86 .46L.62 .46Q.5 .56 .42 .6L.44 .85L.24 .85L.2 .62L-.2 .62L-.24 .85L-.44 .85L-.46 .5Q-.7 .36 -1 .2Z';
const ROCKET = 'M0 -1C.42 -.65 .45 -.1 .34 .4L.62 .75L.6 .95L.2 .7L-.2 .7L-.6 .95L-.62 .75L-.34 .4C-.45 -.1 -.42 -.65 0 -1Z';
const FLAME = 'M-.18 .72Q0 1.25 .18 .72Z';

const flowers = (g: Geo): FrameShape[] => {
  const all = spots(g, 0.85);
  const leaves = all.map((p) => place(LEAF, p.x, p.y, g.t * 0.46, rnd(p.i, 1) * 360)).join('');
  const bloom = (k: number) =>
    all
      .filter((p) => p.i % 3 === k)
      .map((p) => [0, 72, 144, 216, 288].map((a) => place(PETAL, p.x, p.y, g.t * 0.4, a + rnd(p.i) * 72)).join(''))
      .join('');
  return [
    paint('#2F5B3F', band(g)),
    paint('#5E9A55', leaves),
    paint('#F28AA6', bloom(0)),
    paint('#FFF4E6', bloom(1)),
    paint('#F4735A', bloom(2)),
    paint('#F7C948', all.map((p) => circle(p.x, p.y, g.t * 0.1)).join('')),
  ];
};

const sunflowers = (g: Geo): FrameShape[] => {
  const all = spots(g, 1);
  const ring = (s: number, offset: number) =>
    all.map((p) => Array.from({ length: 10 }, (_, k) => place(POINTED_PETAL, p.x, p.y, g.t * s, k * 36 + offset)).join('')).join('');
  return [
    paint('#3E6B37', band(g)),
    paint('#E89A1C', ring(0.49, 18)),
    paint('#FFD23F', ring(0.46, 0)),
    paint('#5A3514', all.map((p) => circle(p.x, p.y, g.t * 0.18)).join('')),
    paint('#8A5A24', all.map((p) => circle(p.x, p.y, g.t * 0.09)).join('')),
  ];
};

const hearts = (g: Geo): FrameShape[] => {
  const all = spots(g, 0.8);
  const some = (keep: (p: Spot) => boolean, s: number) =>
    all.filter(keep).map((p) => place(HEART, p.x, p.y, g.t * s, (rnd(p.i) - 0.5) * 36)).join('');
  return [
    paint('#FFE3E8', band(g)),
    paint('#E23D5B', some((p) => p.i % 2 === 0, 0.36)),
    paint('#F58AA0', some((p) => p.i % 2 === 1, 0.24)),
  ];
};

const trees = (g: Geo): FrameShape[] => {
  const all = spots(g, 0.75);
  const pines = all.filter((p) => p.i % 2 === 0);
  const round = all.filter((p) => p.i % 2 === 1);
  return [
    paint('#BFE3EE', band(g)),
    paint('#7A5230', pines.map((p) => place(TRUNK, p.x, p.y, g.t * 0.44)).join('') + round.map((p) => box(p.x - g.t * 0.05, p.y, g.t * 0.1, g.t * 0.44)).join('')),
    paint('#24694A', pines.map((p) => place(PINE, p.x, p.y, g.t * 0.44)).join('')),
    paint('#5FA04E', round.map((p) => circle(p.x, p.y - g.t * 0.12, g.t * 0.26) + circle(p.x - g.t * 0.16, p.y + g.t * 0.05, g.t * 0.19) + circle(p.x + g.t * 0.16, p.y + g.t * 0.05, g.t * 0.19)).join('')),
  ];
};

const grass = (g: Geo): FrameShape[] => {
  // Blades grow from the outer edge of each side toward the photo.
  const all = spots(g, 0.16);
  const blades = (k: number) =>
    all
      .filter((p) => p.i % 2 === k)
      .map((p) => {
        const a = (p.turn * Math.PI) / 180;
        const x = p.x - (Math.sin(a) * g.t) / 2;
        const y = p.y + (Math.cos(a) * g.t) / 2;
        return place(BLADE, x, y, g.t * (0.55 + rnd(p.i) * 0.4), p.turn + (rnd(p.i, 1) - 0.5) * 30);
      })
      .join('');
  const daisies = spots(g, 2.2);
  return [
    paint('#CDEBF5', band(g)),
    paint('#3C7A35', blades(0)),
    paint('#6DB24A', blades(1)),
    paint('#FFFFFF', daisies.map((p) => [0, 60, 120, 180, 240, 300].map((a) => place(PETAL, p.x, p.y, g.t * 0.17, a)).join('')).join('')),
    paint('#F7C948', daisies.map((p) => circle(p.x, p.y, g.t * 0.05)).join('')),
  ];
};

const brick = (g: Geo): FrameShape[] => {
  const [h, w, m] = [g.t * 0.44, g.t * 1.05, g.t * 0.08];
  const course = (odd: number) =>
    tiles(g, m * 0.5, h, w, m, 0, (k) => k % 2 === odd) + tiles(g, m * 1.5 + h, h, w, m, (w + m) / 2, (k) => k % 2 === odd);
  return [paint('#D9CDBB', band(g)), paint('#B4503A', course(0)), paint('#9C3F30', course(1))];
};

const fabric = (g: Geo): FrameShape[] => [
  paint('#A8323A', band(g)),
  paint('#1F4A46', tiles(g, 0, g.t, g.t * 0.4, g.t * 0.6), { alpha: 0.7 }),
  paint('#1F4A46', tiles(g, g.t * 0.3, g.t * 0.4, g.t * 2, 0), { alpha: 0.55 }),
  paint('#F3E2B8', tiles(g, 0, g.t, g.t * 0.05, g.t * 0.95, -g.t * 0.68), { alpha: 0.8 }),
  paint('#F3E2B8', tiles(g, g.t * 0.82, g.t * 0.04, g.t * 0.2, g.t * 0.12)),
];

const wood = (g: Geo): FrameShape[] => {
  const grain = [0.18, 0.38, 0.55, 0.78]
    .map((v, k) => tiles(g, g.t * v, g.t * 0.025, g.t * (1.3 + k * 0.45), g.t * 0.35, g.t * rnd(k) * 2))
    .join('');
  const { W, H, t, track } = g;
  const mitres = track
    ? track.corners.map((c) => `M${f(track.at(c, 0).x)} ${f(track.at(c, 0).y)}L${f(cornerIn(track, c, t).x)} ${f(cornerIn(track, c, t).y)}`).join('')
    : `M0 0L${f(t)} ${f(t)}M${f(W)} 0L${f(W - t)} ${f(t)}M${f(W)} ${f(H)}L${f(W - t)} ${f(H - t)}M0 ${f(H)}L${f(t)} ${f(H - t)}`;
  return [
    paint('#9A6536', band(g)),
    paint('#6E4322', grain),
    paint('#B98350', tiles(g, g.t * 0.08, g.t * 0.05, g.t * 3, g.t * 0.2)),
    line('#4E2E16', mitres, t * 0.05),
  ];
};

const checkers = (g: Geo): FrameShape[] => {
  const h = g.t / 2;
  return [
    paint('#F6F1E7', band(g)),
    paint('#1C2127', tiles(g, 0, h, h, h) + tiles(g, h, h, h, h, h)),
  ];
};

const stripes = (g: Geo): FrameShape[] => [
  paint('#FFF6EC', band(g)),
  paint('#D94A45', tiles(g, 0, g.t, g.t * 0.35, g.t * 0.35)),
  line('#1C2127', g.track?.line(g.t * 0.92) ?? box(g.t * 0.92, g.t * 0.92, g.W - g.t * 1.84, g.H - g.t * 1.84), g.t * 0.06),
];

const polka = (g: Geo): FrameShape[] => {
  const all = spots(g, 0.55);
  return [
    paint('#1F6F78', band(g)),
    paint('#FFF4E6', all.filter((p) => p.i % 2 === 0).map((p) => circle(p.x, p.y, g.t * 0.18)).join('')),
    paint('#F7C948', all.filter((p) => p.i % 2 === 1).map((p) => circle(p.x, p.y, g.t * 0.11)).join('')),
  ];
};

const dinosaurs = (g: Geo): FrameShape[] => {
  const all = spots(g, 1.15);
  const herd = (art: string, k: number) =>
    all.filter((p) => p.i % 3 === k).map((p) => place(art, p.x, p.y, g.t * 0.46)).join('');
  return [
    paint('#F2DDAE', band(g)),
    paint('#3F7D4F', herd(LONGNECK, 0)),
    paint('#C4612F', herd(PLATED, 1)),
    paint('#2F7F86', herd(LONGNECK, 2)),
    paint('#8A6A42', spots(g, 0.575).filter((p) => p.i % 2 === 1).map((p) => circle(p.x, p.y + g.t * 0.36, g.t * 0.04)).join('')),
  ];
};

/** Small dots scattered over the whole band. */
const dust = (g: Geo, step: number, size: number, seed: number) =>
  spots(g, step)
    .map((p) => circle(p.x + (rnd(p.i, seed) - 0.5) * g.t * 0.3, p.y + (rnd(p.i, seed + 1) - 0.5) * g.t * 0.8, g.t * size * (0.4 + rnd(p.i, seed + 2) * 0.6)))
    .join('');

const stars = (g: Geo): FrameShape[] => {
  const all = spots(g, 0.75);
  const some = (keep: number, s: number) =>
    all.filter((p) => p.i % 2 === keep).map((p) => place(STAR, p.x, p.y, g.t * s * (0.8 + rnd(p.i) * 0.2), (rnd(p.i, 1) - 0.5) * 50)).join('');
  return [
    paint('#132244', band(g)),
    paint('#FFFFFF', dust(g, 0.3, 0.045, 3)),
    paint('#FFD23F', some(0, 0.42)),
    paint('#FFEFAE', some(1, 0.26)),
  ];
};

const space = (g: Geo): FrameShape[] => {
  const all = spots(g, 1.3);
  const planets = all.filter((p) => p.i % 2 === 0);
  const rockets = all.filter((p) => p.i % 2 === 1);
  const rings = planets
    .map((p) => place('M-1.5 .3C-1 .75 1 -.1 1.5 -.35', p.x, p.y, g.t * 0.28))
    .join('');
  return [
    paint('#0B1026', band(g)),
    paint('#FFFFFF', dust(g, 0.28, 0.04, 7)),
    paint('#E8743B', planets.filter((p) => p.i % 4 === 0).map((p) => circle(p.x, p.y, g.t * 0.27)).join('')),
    paint('#4FB3BF', planets.filter((p) => p.i % 4 === 2).map((p) => circle(p.x, p.y, g.t * 0.27)).join('')),
    line('#F3E2B8', rings, g.t * 0.06),
    paint('#F7A531', rockets.map((p) => place(FLAME, p.x, p.y, g.t * 0.4, 35)).join('')),
    paint('#E9EEF2', rockets.map((p) => place(ROCKET, p.x, p.y, g.t * 0.4, 35)).join('')),
    paint('#D94A45', rockets.map((p) => circle(p.x + g.t * 0.06, p.y - g.t * 0.09, g.t * 0.08)).join('')),
  ];
};

const universe = (g: Geo): FrameShape[] => {
  const clouds = (seed: number) =>
    spots(g, 1.4)
      .map((p) => {
        // Drift along the side only, so no cloud reaches over the photo.
        const drift = (rnd(p.i, seed) - 0.5) * g.t;
        const along = p.turn === 0 || p.turn === 180;
        return circle(p.x + (along ? drift : 0), p.y + (along ? 0 : drift), g.t * (0.25 + rnd(p.i, seed + 1) * 0.22));
      })
      .join('');
  const galaxy = 'M0 0C.3 -.25 .7 .2 .3 .5C-.3 .9 -1 .2 -.7 -.4M0 0C-.3 .25 -.7 -.2 -.3 -.5C.3 -.9 1 -.2 .7 .4';
  return [
    paint('#070B1C', band(g)),
    paint('#1D6E8C', clouds(11), { alpha: 0.45 }),
    paint('#C2457A', clouds(23), { alpha: 0.35 }),
    paint('#2F4FB8', clouds(31), { alpha: 0.35 }),
    line('#BFE8FF', spots(g, 4).map((p) => place(galaxy, p.x, p.y, g.t * 0.45, rnd(p.i) * 180)).join(''), g.t * 0.04, { alpha: 0.85 }),
    paint('#FFFFFF', dust(g, 0.2, 0.04, 41)),
    paint('#FFF4C2', spots(g, 1.9).map((p) => place(SPARKLE, p.x, p.y + (rnd(p.i, 5) - 0.5) * g.t * 0.4, g.t * (0.14 + rnd(p.i, 6) * 0.2))).join('')),
  ];
};

const waves = (g: Geo): FrameShape[] => {
  const crest = (v: number) =>
    spots(g, 0.7)
      .map((p) => place('M-.5 .12Q-.25 -.3 0 0Q.25 .3 .5 -.12', p.x, p.y + 0, g.t * 0.75, p.turn) + place('M-.5 .12Q-.25 -.3 0 0', p.x, p.y, g.t * v, p.turn))
      .join('');
  return [
    paint('#155E82', band(g)),
    paint('#1E86A8', tiles(g, g.t * 0.55, g.t * 0.45, g.t * 3, 0)),
    line('#E8F7FB', crest(0.35), g.t * 0.09),
  ];
};

const confetti = (g: Geo): FrameShape[] => {
  const all = spots(g, 0.22);
  const some = (k: number) =>
    all
      .filter((p) => p.i % 4 === k)
      .map((p) => place('M-1 -.45L1 -.45L1 .45L-1 .45Z', p.x, p.y + (rnd(p.i, 2) - 0.5) * g.t * 0.6, g.t * 0.11, rnd(p.i) * 180))
      .join('');
  return [paint('#FFFDF7', band(g)), paint('#E23D5B', some(0)), paint('#F7A531', some(1)), paint('#2F9E77', some(2)), paint('#2F6FD0', some(3))];
};

const snow = (g: Geo): FrameShape[] => {
  const flakes = spots(g, 0.9)
    .map((p) =>
      [0, 60, 120]
        .map((a) => place('M0 -1L0 1M-.28 -.8L0 -.55L.28 -.8M-.28 .8L0 .55L.28 .8', p.x, p.y, g.t * (0.24 + rnd(p.i) * 0.16), a + rnd(p.i, 1) * 60))
        .join(''),
    )
    .join('');
  return [paint('#3C6E91', band(g)), paint('#FFFFFF', dust(g, 0.35, 0.05, 13)), line('#FFFFFF', flakes, g.t * 0.045)];
};

const autumn = (g: Geo): FrameShape[] => {
  const all = spots(g, 0.42);
  const some = (k: number) =>
    all
      .filter((p) => p.i % 3 === k)
      .map((p) => place(LEAF, p.x, p.y + (rnd(p.i, 4) - 0.5) * g.t * 0.2, g.t * (0.28 + rnd(p.i, 3) * 0.14), rnd(p.i) * 360))
      .join('');
  return [paint('#4A2E1F', band(g)), paint('#D9622B', some(0)), paint('#E9A23B', some(1)), paint('#B23A2B', some(2))];
};

export const THEMED_FRAMES: { id: string; name: string; shapes: (g: Geo) => FrameShape[] }[] = [
  { id: 'flowers', name: 'Flowers', shapes: flowers },
  { id: 'sunflowers', name: 'Sunflowers', shapes: sunflowers },
  { id: 'hearts', name: 'Hearts', shapes: hearts },
  { id: 'trees', name: 'Trees', shapes: trees },
  { id: 'grass', name: 'Grass', shapes: grass },
  { id: 'leaves', name: 'Autumn leaves', shapes: autumn },
  { id: 'brick', name: 'Brick', shapes: brick },
  { id: 'wood', name: 'Wood', shapes: wood },
  { id: 'fabric', name: 'Fabric', shapes: fabric },
  { id: 'checkers', name: 'Checkers', shapes: checkers },
  { id: 'stripes', name: 'Stripes', shapes: stripes },
  { id: 'polka', name: 'Polka dots', shapes: polka },
  { id: 'dinosaurs', name: 'Dinosaurs', shapes: dinosaurs },
  { id: 'stars', name: 'Stars', shapes: stars },
  { id: 'space', name: 'Space', shapes: space },
  { id: 'universe', name: 'Universe', shapes: universe },
  { id: 'waves', name: 'Ocean waves', shapes: waves },
  { id: 'snow', name: 'Snowflakes', shapes: snow },
  { id: 'confetti', name: 'Confetti', shapes: confetti },
];
