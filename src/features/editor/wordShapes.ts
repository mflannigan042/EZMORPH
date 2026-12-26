/**
 * Word shapes: where each letter goes when a word is spelled around a circle,
 * along a zigzag, from top to bottom and so on. Plain geometry (no React or
 * Skia), so it can be tested directly.
 */

export type WordShape = 'straight' | 'circle' | 'arch' | 'valley' | 'wave' | 'zigzag' | 'slant' | 'stairs' | 'vertical';

export const WORD_SHAPES: { id: WordShape; label: string }[] = [
  { id: 'straight', label: 'Straight' },
  { id: 'circle', label: 'Circle' },
  { id: 'arch', label: 'Arch' },
  { id: 'valley', label: 'Smile' },
  { id: 'wave', label: 'Wave' },
  { id: 'zigzag', label: 'Zigzag' },
  { id: 'slant', label: 'Slant' },
  { id: 'stairs', label: 'Stairs' },
  { id: 'vertical', label: 'Vertical' },
];

/** A letter's centre, relative to the centre of the whole word, and its tilt in degrees (clockwise). */
export type Glyph = { char: string; x: number; y: number; rotation: number };
export type WordLayout = { glyphs: Glyph[]; w: number; h: number };

/** Code points that belong to the character before them: accents, emoji variations and skin tones. */
const joins = (cp: number) =>
  (cp >= 0x300 && cp <= 0x36f) ||
  (cp >= 0x1ab0 && cp <= 0x1aff) ||
  (cp >= 0x20d0 && cp <= 0x20ff) ||
  (cp >= 0xfe00 && cp <= 0xfe0f) ||
  (cp >= 0x1f3fb && cp <= 0x1f3ff) ||
  (cp >= 0xe0020 && cp <= 0xe007f);
const flagHalf = (cp: number) => cp >= 0x1f1e6 && cp <= 0x1f1ff;

/** The characters as a person sees them, so an emoji or a flag is never split apart. Lines are joined by a space. */
export function splitLetters(text: string): string[] {
  const out: string[] = [];
  let glue = false;
  for (const c of text.trim().replace(/\s+/g, ' ')) {
    const cp = c.codePointAt(0)!;
    const last = out[out.length - 1];
    const flag = flagHalf(cp) && last !== undefined && last.length === 2 && flagHalf(last.codePointAt(0)!);
    if (last !== undefined && (glue || joins(cp) || cp === 0x200d || flag)) out[out.length - 1] = last + c;
    else out.push(c);
    glue = cp === 0x200d;
  }
  return out;
}

const DEG = 180 / Math.PI;
/** How steep the zigzag and the slanted line are. */
const ZIGZAG_ANGLE = 35 / DEG;
const SLANT_ANGLE = 25 / DEG;

/**
 * Places letters of the given widths, `height` tall, in a shape. The result is
 * centred on (0, 0) and `w` × `h` is the box around the tilted letters.
 */
export function layoutWord(shape: Exclude<WordShape, 'straight'>, letters: string[], widths: number[], height: number): WordLayout {
  const gap = height * 0.04;
  const advance = widths.map((w) => w + gap);
  const total = advance.reduce((a, b) => a + b, 0);
  // Distance along the word to each letter's centre.
  const along: number[] = [];
  let run = 0;
  for (const a of advance) {
    along.push(run + a / 2);
    run += a;
  }
  const average = total / Math.max(1, letters.length);

  let at: (i: number) => { x: number; y: number; rotation: number };
  if (shape === 'circle') {
    // One word space is left between the end and the start.
    const r = Math.max((total + height * 0.6) / (2 * Math.PI), height * 0.9);
    at = (i) => {
      const a = -Math.PI / 2 + (along[i] - total / 2) / r;
      return { x: r * Math.cos(a), y: r * Math.sin(a), rotation: a * DEG + 90 };
    };
  } else if (shape === 'arch' || shape === 'valley') {
    const r = Math.max(total / (150 / DEG), height * 1.2);
    const up = shape === 'arch' ? 1 : -1;
    at = (i) => {
      const t = (along[i] - total / 2) / r;
      return { x: r * Math.sin(t), y: up * r * (1 - Math.cos(t)), rotation: up * t * DEG };
    };
  } else if (shape === 'wave') {
    const amp = height * 0.45;
    const k = (2 * Math.PI) / Math.max(total, height * 4);
    at = (i) => ({
      x: along[i],
      y: -amp * Math.sin(k * along[i]),
      rotation: Math.atan(-amp * k * Math.cos(k * along[i])) * DEG,
    });
  } else if (shape === 'zigzag') {
    // About three letters climb, then three fall.
    const run3 = Math.max(average * 3, 1);
    at = (i) => {
      const seg = Math.floor(along[i] / run3);
      const t = along[i] / run3 - seg;
      const rising = seg % 2 === 0;
      return {
        x: along[i] * Math.cos(ZIGZAG_ANGLE),
        y: (rising ? -t : t - 1) * run3 * Math.sin(ZIGZAG_ANGLE),
        rotation: (rising ? -1 : 1) * ZIGZAG_ANGLE * DEG,
      };
    };
  } else if (shape === 'slant') {
    at = (i) => ({
      x: along[i] * Math.cos(SLANT_ANGLE),
      y: -along[i] * Math.sin(SLANT_ANGLE),
      rotation: -SLANT_ANGLE * DEG,
    });
  } else if (shape === 'stairs') {
    at = (i) => ({ x: along[i], y: i * height * 0.35, rotation: 0 });
  } else {
    let y = 0;
    const centres = letters.map((c) => {
      const step = c === ' ' ? height * 0.45 : height * 0.9;
      y += step;
      return y - step / 2;
    });
    at = (i) => ({ x: 0, y: centres[i], rotation: 0 });
  }

  const glyphs: Glyph[] = letters.map((char, i) => ({ char, ...at(i) }));
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  glyphs.forEach((g, i) => {
    const c = Math.abs(Math.cos(g.rotation / DEG));
    const s = Math.abs(Math.sin(g.rotation / DEG));
    const halfW = (widths[i] * c + height * s) / 2;
    const halfH = (widths[i] * s + height * c) / 2;
    left = Math.min(left, g.x - halfW);
    right = Math.max(right, g.x + halfW);
    top = Math.min(top, g.y - halfH);
    bottom = Math.max(bottom, g.y + halfH);
  });
  if (!glyphs.length) return { glyphs, w: 0, h: 0 };
  const mx = (left + right) / 2;
  const my = (top + bottom) / 2;
  return { glyphs: glyphs.map((g) => ({ ...g, x: g.x - mx, y: g.y - my })), w: right - left, h: bottom - top };
}
