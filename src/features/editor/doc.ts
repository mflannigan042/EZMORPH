import { BORDER_COLORS, SIZE_PRESETS } from '../../constants/presets.ts';
import { DEFAULT_DPI, type SizeUnit } from '../sizes/customSize.ts';
import type { BackdropSettings } from '../background/spec.ts';
import type { Background, EditState, FitMode, Rotation } from './EditorCanvas.tsx';
import { layersFromSaved, type Layer } from './layers.ts';
import { NO_ADJUSTMENTS, type Adjustments } from './looks.ts';
import { effectFor } from './effects.ts';
import { parseBox, type Crop, type CropBox } from './cropBox.ts';
import type { ToolId } from './tools.ts';

/** Saved projects store the id, so none of these may be renamed. `output` ("Match size") has no fixed ratio: it follows the output shape. */
export const CROPS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'free', label: 'Freeform', ratio: null },
  { id: 'original', label: 'Original', ratio: null },
  { id: 'output', label: 'Match size', ratio: null },
  { id: '1:1', label: 'Square', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '5:4', label: '5:4', ratio: 5 / 4 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '2:3', label: '2:3', ratio: 2 / 3 },
  { id: '3:2', label: '3:2', ratio: 3 / 2 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '21:9', label: '21:9', ratio: 21 / 9 },
  { id: '2:1', label: '2:1', ratio: 2 },
  { id: '1:2', label: '1:2', ratio: 1 / 2 },
  { id: '1.91:1', label: '1.91:1', ratio: 1.91 },
];

/**
 * The crop ratio for a crop id. "Match size" crops to the shape of the output (`outputRatio`, width over
 * height across every slide); with no output shape to match (Original size) it crops nothing.
 */
export function cropRatio(id: string, outputRatio: number | null = null): number | null {
  if (id === 'output') return outputRatio;
  return CROPS.find((c) => c.id === id)?.ratio ?? null;
}

/** What the photo is cropped to: the box drawn by hand if there is one, else the chosen shape. */
export const cropOf = (doc: Pick<Doc, 'crop' | 'cropBox'>, outputRatio: number | null = null): Crop =>
  doc.crop === 'original' ? null : (doc.cropBox ?? cropRatio(doc.crop, outputRatio));

/** The crops worth offering for an output: Original size has no frame to match, so no "Match size". */
export const cropChoices = (presetId: string) => (presetId === 'original' ? CROPS.filter((c) => c.id !== 'output') : CROPS);

/** Everything the user can change, kept together so undo and redo cover all of it. */
export type Doc = BackdropSettings & {
  /** A preset id, 'custom', or 'original' (the photo's own pixels after rotation and crop). */
  presetId: string;
  customW: number;
  customH: number;
  /** How the custom size is typed and shown. The size itself is always kept in pixels. */
  customUnit: SizeUnit;
  customDpi: number;
  /** Width / height while "Lock ratio" is on, otherwise null. */
  customRatio: number | null;
  /** `stretch` pulls the photo to the exact frame shape. */
  fit: FitMode;
  zoom: number;
  /** Where the photo sits across its overflow, -1..1, 0 = centred (see features/editor/fit.ts). */
  panX: number;
  panY: number;
  /** `transparent` leaves the background see-through (PNG and WebP keep it; a JPG export fills it with white). */
  background: Background;
  color: string;
  padding: number;
  radius: number;
  shadow: boolean;
  /** Border style id from features/editor/frames.ts, or 'none', and its colour. */
  frame: string;
  frameColor: string;
  look: string;
  /** How much of the look shows, 0..100. */
  lookStrength: number;
  adj: Adjustments;
  /** Text and stickers over the photo, bottom to top. */
  layers: Layer[];
  rotation: Rotation;
  flipH: boolean;
  flipV: boolean;
  crop: string;
  /** The crop box drawn by hand, or null for the largest one of the chosen shape (see cropBox.ts). */
  cropBox: CropBox | null;
  cropX: number;
  cropY: number;
  /** 1 for a single photo; 2..10 for a carousel of that many slides. */
  slides: number;
};

export const START_DOC: Doc = {
  presetId: SIZE_PRESETS[0].id,
  customW: 1080,
  customH: 1080,
  customUnit: 'px',
  customDpi: DEFAULT_DPI,
  customRatio: null,
  fit: 'contain',
  zoom: 1,
  panX: 0,
  panY: 0,
  background: 'blur',
  color: BORDER_COLORS[0],
  // No border to start with, so the photo is as big as its frame allows. Border adds one.
  padding: 0,
  radius: 0,
  shadow: true,
  frame: 'none',
  frameColor: BORDER_COLORS[0],
  look: 'original',
  lookStrength: 100,
  adj: NO_ADJUSTMENTS,
  layers: [],
  rotation: 0,
  flipH: false,
  flipV: false,
  crop: 'original',
  cropBox: null,
  cropX: 0,
  cropY: 0,
  slides: 1,
};

/** Saved settings over today's defaults, so projects saved by older versions still open. */
export function restoreDoc(saved: unknown): Doc {
  if (!saved || typeof saved !== 'object') return START_DOC;
  // Projects saved before text layers had a single `caption`; layersFromSaved turns it into a layer.
  const { caption: _old, ...s } = saved as Partial<Doc> & { caption?: unknown };
  return { ...START_DOC, ...s, adj: { ...NO_ADJUSTMENTS, ...s.adj }, cropBox: parseBox(s.cropBox), layers: layersFromSaved(saved as never) };
}

/**
 * What the renderer needs, from the doc and the colour matrix its look and adjustments make.
 * `outputRatio` is the output shape (width over height across all slides) that the "Match size" crop follows.
 */
export function editStateFromDoc(doc: Doc, matrix: number[], outputRatio: number | null = null): EditState {
  return {
    fit: doc.fit,
    zoom: doc.zoom,
    panX: doc.panX,
    panY: doc.panY,
    background: doc.background,
    gradientFrom: doc.gradientFrom,
    gradientTo: doc.gradientTo,
    gradientIntensity: doc.gradientIntensity,
    bgBlur: doc.bgBlur,
    bgPhoto: doc.bgPhoto,
    bgZoom: doc.bgZoom,
    bgShape: doc.bgShape,
    color: doc.color,
    padding: doc.padding,
    radius: doc.radius,
    shadow: doc.shadow,
    frame: doc.frame,
    frameColor: doc.frameColor,
    matrix,
    effect: effectFor(doc.look, doc.lookStrength, doc.adj),
    vignette: doc.adj.vignette,
    sharpen: doc.adj.sharpen,
    clarity: doc.adj.clarity,
    grain: doc.adj.grain,
    layers: doc.layers,
    rotation: doc.rotation,
    flipH: doc.flipH,
    flipV: doc.flipV,
    crop: cropOf(doc, outputRatio),
    cropX: doc.cropX,
    cropY: doc.cropY,
    slides: doc.slides,
    adj: doc.adj,
  };
}

/** The starting doc for work on the photo's own size: no border or shadow, so every pixel of the photo is output. */
export const ORIGINAL_START: Doc = { ...START_DOC, presetId: 'original', padding: 0, shadow: false };

/**
 * Choosing Original size: the default border would shrink the photo inside its own pixels, so it goes,
 * unless the user picked a border style.
 */
export function originalSizePatch(d: Doc): Partial<Doc> {
  return d.frame === 'none' ? { presetId: 'original', padding: 0, shadow: false } : { presetId: 'original' };
}

/** The doc a new visit starts from: Compress, Upscale and Resize > Crop work on the photo's own size. */
export function startDocFor(tool: ToolId | undefined, sub?: string): Doc {
  if (tool === 'compress' || tool === 'upscale' || (tool === 'resize' && sub === 'crop')) {
    return { ...ORIGINAL_START };
  }
  return { ...START_DOC };
}
