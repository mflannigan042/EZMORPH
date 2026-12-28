import { isBox, type Crop } from './cropBox.ts';

/**
 * Where the photo sits in the frame. Pure maths (no Skia, no React) so the
 * preview, the export and the touch handling all agree and can be tested.
 */
/**
 * contain: the whole photo inside the frame. cover: the photo fills the frame and the edges are cropped.
 * stretch: the photo is pulled to the exact frame shape, so it is squashed or stretched out of proportion.
 */
export type FitKind = 'contain' | 'cover' | 'stretch';

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Size of the photo after rotation and crop, in source pixels. `crop` is the
 * wanted width / height, a box the person drew, or null for the whole photo.
 */
export function croppedSize(iw: number, ih: number, rotation: number, crop: Crop): { w: number; h: number } {
  const turned = rotation === 90 || rotation === 270;
  const ow = turned ? ih : iw;
  const oh = turned ? iw : ih;
  if (!crop) return { w: ow, h: oh };
  if (isBox(crop)) return { w: ow * crop.w, h: oh * crop.h };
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
  /** The least the photo can move either way, as a share of its size. 0 when unset. */
  slack?: number;
  /** With `contain`: how much bigger than wholly in view it may be to fill the frame. 1 when unset. */
  fill?: number;
};

export type FitLayout = {
  /** Output pixels per photo pixel. For Stretch the two axes differ; this is the mean of them. */
  s: number;
  /** Output pixels per photo pixel across and down. Equal to `s` unless the fit is Stretch. */
  sx: number;
  sy: number;
  dw: number;
  dh: number;
  /** Top-left of the photo in the output. */
  dx: number;
  dy: number;
  /** How far the photo can move either way from centre before an edge shows. 0 when it fits. */
  overflowX: number;
  overflowY: number;
};

export function fitLayout({ ow, oh, width, height, pad, fit, zoom, panX, panY, slack = 0, fill = 1 }: FitInput): FitLayout {
  const aw = width - 2 * pad;
  const ah = height - 2 * pad;
  const [whole, full] = [Math.min(aw / ow, ah / oh), Math.max(aw / ow, ah / oh)];
  const base = fit === 'contain' ? Math.min(full, whole * fill) : full;
  const sx = (fit === 'stretch' ? aw / ow : base) * zoom;
  const sy = (fit === 'stretch' ? ah / oh : base) * zoom;
  const s = (sx + sy) / 2;
  const dw = ow * sx;
  const dh = oh * sy;
  const overflowX = Math.max(0, (dw - aw) / 2, dw * slack);
  const overflowY = Math.max(0, (dh - ah) / 2, dh * slack);
  return {
    s,
    sx,
    sy,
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
