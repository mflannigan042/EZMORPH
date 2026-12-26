/** Colour maths for the colour picker and the canvas. Hue is 0-360, saturation and value 0-100, alpha 0-1. */
export type Rgba = { r: number; g: number; b: number; a: number };
export type Hsva = { h: number; s: number; v: number; a: number };
export type Hsl = { h: number; s: number; l: number };

export const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n));
const tenth = (n: number) => Math.round(n * 10) / 10;

/** Parses `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa` (with or without `#`). */
export function parseHex(input: string): Rgba | null {
  const raw = input.trim().replace(/^#/, '');
  if (!/^([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw)) return null;
  const full = raw.length <= 4 ? [...raw].map((c) => c + c).join('') : raw;
  const at = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return { r: at(0), g: at(2), b: at(4), a: full.length === 8 ? at(6) / 255 : 1 };
}

/** A stored colour: hex, or the `rgb()` / `rgba()` text that older saved projects hold. */
export function parseColor(color: string): Rgba {
  const hex = parseHex(color);
  if (hex) return hex;
  const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*(\d*\.?\d+)\s*)?\)$/i.exec(color.trim());
  if (!rgb) throw new TypeError(`Unsupported color value: ${color}`);
  const [r, g, b] = [rgb[1], rgb[2], rgb[3]].map((n) => clamp(Number(n), 0, 255));
  return { r, g, b, a: rgb[4] === undefined ? 1 : clamp(Number(rgb[4]), 0, 1) };
}

const hex2 = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');

/** `#RRGGBB`, or `#RRGGBBAA` when `withAlpha` and the colour is see-through. */
export function rgbaToHex({ r, g, b, a }: Rgba, withAlpha = false): string {
  const base = `#${hex2(r)}${hex2(g)}${hex2(b)}`;
  return (withAlpha && a < 1 ? `${base}${hex2(a * 255)}` : base).toUpperCase();
}

export function hsvaToRgba({ h, s, v, a }: Hsva): Rgba {
  const hh = (((h % 360) + 360) % 360) / 60;
  const c = (v / 100) * (s / 100);
  const x = c * (1 - Math.abs((hh % 2) - 1));
  const m = v / 100 - c;
  const [r, g, b] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][Math.floor(hh) % 6];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255), a };
}

export function rgbaToHsva({ r, g, b, a }: Rgba): Hsva {
  const [rr, gg, bb] = [r / 255, g / 255, b / 255];
  const max = Math.max(rr, gg, bb);
  const d = max - Math.min(rr, gg, bb);
  let h = 0;
  if (d !== 0) {
    if (max === rr) h = 60 * (((gg - bb) / d) % 6);
    else if (max === gg) h = 60 * ((bb - rr) / d + 2);
    else h = 60 * ((rr - gg) / d + 4);
  }
  return { h: tenth((h + 360) % 360), s: max === 0 ? 0 : tenth((d / max) * 100), v: tenth(max * 100), a };
}

export function hsvaToHsl({ h, s, v }: Hsva): Hsl {
  const vv = v / 100;
  const l = vv * (1 - s / 200);
  const sl = l === 0 || l === 1 ? 0 : (vv - l) / Math.min(l, 1 - l);
  return { h: Math.round(h), s: Math.round(sl * 100), l: Math.round(l * 100) };
}

export function hslToHsva({ h, s, l }: Hsl, a: number): Hsva {
  const ll = l / 100;
  const v = ll + (s / 100) * Math.min(ll, 1 - ll);
  return { h: ((h % 360) + 360) % 360, s: v === 0 ? 0 : 200 * (1 - ll / v), v: v * 100, a };
}
