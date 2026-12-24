export type Rgba = { r: number; g: number; b: number; a: number };
export type Hsva = { hue: number; saturation: number; value: number; alpha: number };

export function parseColor(color: string): Rgba {
  const value = color.trim();
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value);
  if (hex) {
    let digits = hex[1];
    if (digits.length === 3 || digits.length === 4) digits = [...digits].map((c) => c + c).join('');
    const hasAlpha = digits.length === 8;
    return {
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: hasAlpha ? parseInt(digits.slice(6, 8), 16) / 255 : 1,
    };
  }

  const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*(?:,\s*(\d*\.?\d+)\s*)?\)$/i.exec(value);
  if (rgb) {
    const channel = (n: string) => Math.min(255, Math.max(0, Number(n)));
    return {
      r: channel(rgb[1]),
      g: channel(rgb[2]),
      b: channel(rgb[3]),
      a: rgb[4] === undefined ? 1 : Math.min(1, Math.max(0, Number(rgb[4]))),
    };
  }

  throw new TypeError(`Unsupported color value: ${color}`);
}

export function colorToHsva(color: string): Hsva {
  const { r: red, g: green, b: blue, a: alpha } = parseColor(color);
  const r = red / 255;
  const g = green / 255;
  const b = blue / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    if (max === r) hue = 60 * (((g - b) / delta) % 6);
    else if (max === g) hue = 60 * ((b - r) / delta + 2);
    else hue = 60 * ((r - g) / delta + 4);
  }

  return {
    hue: (hue + 360) % 360,
    saturation: max === 0 ? 0 : delta / max,
    value: max,
    alpha,
  };
}

export function colorFromHsva(color: Hsva): string {
  const hue = ((color.hue % 360) + 360) % 360;
  const saturation = clamp01(color.saturation);
  const value = clamp01(color.value);
  const alpha = clamp01(color.alpha);
  const chroma = value * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = value - chroma;
  let rgb: [number, number, number];

  if (hue < 60) rgb = [chroma, x, 0];
  else if (hue < 120) rgb = [x, chroma, 0];
  else if (hue < 180) rgb = [0, chroma, x];
  else if (hue < 240) rgb = [0, x, chroma];
  else if (hue < 300) rgb = [x, 0, chroma];
  else rgb = [chroma, 0, x];

  const channels = rgb.map((channel) => Math.round((channel + match) * 255));
  return `rgba(${channels[0]}, ${channels[1]}, ${channels[2]}, ${Number(alpha.toFixed(3))})`;
}

export function colorHex(color: string): string {
  const { r, g, b } = parseColor(color);
  return `#${[r, g, b].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
