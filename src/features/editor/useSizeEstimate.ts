import type { SkImage, SkTypefaceFontProvider } from '@shopify/react-native-skia';
import { useEffect, useRef, useState } from 'react';

import type { SizePreset } from '@/constants/presets';
import { EXPORT_FORMATS, type ExportFormat } from '@/features/editor/exportFormat';
import { encodeImage, flattenForFormat, type EncodeSettings } from '@/features/export/encodeImage';
import { renderEdit, renderSlide, skiaEncoder } from '@/features/export/render';

import type { EditState } from './EditorCanvas';
import { estimateKey, isCurrent } from './estimateKey';

/** Wait this long after the last change before measuring, so dragging a slider doesn't encode on every step. */
const ESTIMATE_DELAY_MS = 600;

export type SizeEstimate = {
  bytes: number | null;
  /** The same render at quality 100, or null when the chosen quality already is. */
  fullBytes: number | null;
  /** Quality the encoder settled on (it drops below the slider to fit a size limit). Null for PNG. */
  quality: number | null;
  /** "Could not get under …" when the size limit can't be met. */
  missed: string | null;
  /** The two files as data addresses, for the compare view. Null until a measurement has landed. */
  compressedUri: string | null;
  fullUri: string | null;
  /** The last two files that landed, even when they are for older settings. Only for showing dimmed behind "Estimating…". */
  lastUris: { compressed: string; full: string } | null;
  /** True whenever what is shown was measured for older settings. Show "Estimating…", never that size. */
  estimating: boolean;
};

type Result = Omit<SizeEstimate, 'estimating' | 'lastUris'> & { key: string; image: SkImage };

const dataUri = (format: ExportFormat, base64: string) => `data:${EXPORT_FORMATS[format].mime};base64,${base64}`;

/**
 * Measures the real file the current settings would save: renders the edit (the first slide of a carousel),
 * encodes it, and reports the size. Runs only while `enabled`, since a 12 MP encode blocks the page for a moment.
 */
export function useSizeEstimate(a: {
  image: SkImage | null;
  state: EditState;
  fonts: SkTypefaceFontProvider | null;
  preset: SizePreset;
  slides: number;
  settings: EncodeSettings;
  enabled: boolean;
}): SizeEstimate {
  const { image, enabled } = a;
  const key = estimateKey({
    enabled,
    hasImage: image !== null,
    state: a.state,
    width: a.preset.width,
    height: a.preset.height,
    slides: a.slides,
    settings: a.settings,
    fontsLoaded: a.fonts !== null,
  });

  const latest = useRef(a);
  useEffect(() => {
    latest.current = a;
  });
  const [result, setResult] = useState<Result | null>(null);
  // With Compress closed (or no photo) the two data addresses are megabytes of text held for nothing.
  if (key === null && result !== null) setResult(null);

  useEffect(() => {
    if (!key || !image) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { fonts, preset, slides, settings } = latest.current;
      // The measured file is the one an export would make, so a transparent background is filled for a JPG.
      const state = flattenForFormat(latest.current.state, settings.format);
      const base = { key, image };
      const none = { bytes: null, fullBytes: null, quality: null, missed: null, compressedUri: null, fullUri: null };
      let rendered: SkImage | null = null;
      let next: Result;
      try {
        rendered =
          slides > 1
            ? await renderSlide({ image, width: preset.width, height: preset.height, state, fonts, index: 0, fullWidth: preset.width * slides })
            : await renderEdit({ image, width: preset.width, height: preset.height, state, fonts });
        if (cancelled) return;
        // encodeImage already makes the quality 100 file to measure it; keep it instead of encoding twice.
        const cache = new Map<string, string>();
        const raw = skiaEncoder(rendered);
        const encodeAt = (f: ExportFormat, q: number) => {
          const id = `${f}-${q}`;
          const hit = cache.get(id) ?? raw(f, q);
          cache.set(id, hit);
          return hit;
        };
        const { base64, info } = encodeImage(encodeAt, settings);
        const fullB64 = info.quality === null || info.quality >= 100 ? base64 : encodeAt(settings.format, 100);
        next = {
          ...base,
          bytes: info.bytes,
          fullBytes: info.fullBytes,
          quality: info.quality,
          missed: info.missed,
          compressedUri: dataUri(settings.format, base64),
          fullUri: dataUri(settings.format, fullB64),
        };
      } catch {
        next = { ...base, ...none };
      } finally {
        rendered?.dispose();
      }
      if (!cancelled) setResult(next);
    }, ESTIMATE_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, image]);

  const current = isCurrent(result, key, image) ? result : null;
  const lastUris =
    result && result.image === image && result.compressedUri && result.fullUri
      ? { compressed: result.compressedUri, full: result.fullUri }
      : null;
  return {
    lastUris,
    bytes: current?.bytes ?? null,
    fullBytes: current?.fullBytes ?? null,
    quality: current?.quality ?? null,
    missed: current?.missed ?? null,
    compressedUri: current?.compressedUri ?? null,
    fullUri: current?.fullUri ?? null,
    estimating: key !== null && current === null,
  };
}
