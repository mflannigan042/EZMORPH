/**
 * Where the photo sits in the frame. Pure maths (no Skia, no React) so the
 * preview, the export and the touch handling all agree and can be tested.
 */
export type FitKind = 'contain' | 'cover';

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Size of the photo after rotation and crop, in source pixels. `crop` is the
 * wanted width / height, or null for the whole photo.
 */
export function croppedSize(iw: number, ih: number, rotation: number, crop: number | null): { w: number; h: number } {
  const turned = rotation === 90 || rotation === 270;
  const ow = turned ? ih : iw;
  const oh = turned ? iw : ih;
  if (!crop) return { w: ow, h: oh };
  return ow / oh > crop ? { w: oh * crop, h: oh } : { w: ow, h: ow / crop };
}

export type FitInput = {
  /** Size of the rotated, cropped photo. */
  ow: number;
  oh: number;
  /** Output size and the border width on each side, in output pixels. */
  width: number;
  height: number;
  pad: number;
  fit: FitKind;
  zoom: number;
  /** -1..1: how far the photo is moved across its overflow. 0 is centred. */
  panX: number;
  panY: number;
};

export type FitLayout = {
  /** Output pixels per photo pixel. */
  s: number;
  dw: number;
  dh: number;
  /** Top-left of the photo in the output. */
  dx: number;
  dy: number;
  /** How far the photo can move either way from centre before an edge shows. 0 when it fits. */
  overflowX: number;
  overflowY: number;
};

export function fitLayout({ ow, oh, width, height, pad, fit, zoom, panX, panY }: FitInput): FitLayout {
  const aw = width - 2 * pad;
  const ah = height - 2 * pad;
  const base = fit === 'contain' ? Math.min(aw / ow, ah / oh) : Math.max(aw / ow, ah / oh);
  const s = base * zoom;
  const dw = ow * s;
  const dh = oh * s;
  const overflowX = Math.max(0, (dw - aw) / 2);
  const overflowY = Math.max(0, (dh - ah) / 2);
  return {
    s,
    dw,
    dh,
    dx: (width - dw) / 2 + clamp(panX, -1, 1) * overflowX,
    dy: (height - dh) / 2 + clamp(panY, -1, 1) * overflowY,
    overflowX,
    overflowY,
  };
}

/** The pan after dragging the photo `delta` output pixels, stopping where an edge would show. */
export function panFromDrag(start: number, delta: number, overflow: number): number {
  return overflow > 0 ? clamp(start + delta / overflow, -1, 1) : 0;
}

/** Zoom after a two-finger pinch moved the fingers from `startDist` apart to `dist` apart. */
export function pinchZoom(startZoom: number, startDist: number, dist: number): number {
  return startDist > 0 ? clamp(startZoom * (dist / startDist), ZOOM_MIN, ZOOM_MAX) : startZoom;
}
