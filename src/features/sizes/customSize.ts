import { CUSTOM_MAX, CUSTOM_MIN } from '../../constants/presets.ts';

/**
 * Custom output sizes. Pixels are the only stored truth; inches and cm are a
 * way to type and read them at a chosen DPI, so an export is always whole pixels.
 */
export type SizeUnit = 'px' | 'in' | 'cm';
export const SIZE_UNITS: SizeUnit[] = ['px', 'in', 'cm'];
export const DPI_OPTIONS = [72, 150, 300] as const;
export const DEFAULT_DPI = 300;

const CM_PER_INCH = 2.54;

export type Size = { w: number; h: number };

export const clampPx = (n: number): number => Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(n) || CUSTOM_MIN));

export function toPx(value: number, unit: SizeUnit, dpi: number): number {
  if (unit === 'px') return Math.round(value);
  return Math.round(unit === 'in' ? value * dpi : (value / CM_PER_INCH) * dpi);
}

export function fromPx(px: number, unit: SizeUnit, dpi: number): number {
  if (unit === 'px') return px;
  return unit === 'in' ? px / dpi : (px / dpi) * CM_PER_INCH;
}

/** A size as people read it: up to two decimals, no trailing zeros. */
export const formatUnit = (px: number, unit: SizeUnit, dpi: number): string =>
  String(Number(fromPx(px, unit, dpi).toFixed(unit === 'px' ? 0 : 2)));

/** Typed text as a number in the unit, or null when it isn't a positive number. A comma counts as a decimal point. */
export function parseSizeText(text: string, unit: SizeUnit): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return null;
  const n = Number(t);
  if (!(n > 0)) return null;
  return unit === 'px' ? Math.round(n) : n;
}

/**
 * Sets one side in pixels. With a locked `ratio` (width / height) the other side
 * follows; if that pushes a side past the limits, both are pulled back together so the ratio holds.
 */
export function setSide(side: 'w' | 'h', px: number, size: Size, ratio: number | null): Size {
  if (ratio === null) return side === 'w' ? { w: clampPx(px), h: size.h } : { w: size.w, h: clampPx(px) };
  const other = (v: number) => (side === 'w' ? v / ratio : v * ratio);
  const back = (v: number) => (side === 'w' ? v * ratio : v / ratio);
  let a = clampPx(px);
  let b = clampPx(other(a));
  a = clampPx(back(b));
  b = clampPx(other(a));
  return side === 'w' ? { w: a, h: b } : { w: b, h: a };
}

export const swapSize = (s: Size): Size => ({ w: s.h, h: s.w });
