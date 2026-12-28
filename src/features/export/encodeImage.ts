import { shapeOf } from '../background/shape.ts';
import { matteFor } from '../background/spec.ts';
import { EXPORT_FORMATS, MIN_QUALITY, needsWhiteFill, type ExportFormat } from '../editor/exportFormat.ts';
import { base64Bytes, formatBytes, formatKB, kbToBytes, searchQuality, searchQualityAsync } from '../sizes/targetSize.ts';

export type EncodeSettings = { format: ExportFormat; quality: number; maxKB: number | null };

type EncodeInfo = {
  bytes: number;
  quality: number | null;
  fullBytes: number | null;
  /** Set when the file-size limit could not be met, with the message to show. */
  missed: string | null;
};

type EncodeAt = (format: ExportFormat, quality: number) => string;

const limitMissed = (maxKB: number, bytes: number) =>
  `Could not get under ${formatKB(maxKB)} at this size. The smallest was ${formatBytes(bytes)}. Choose a smaller size to go lower.`;

/** `encodeAt` with each quality made once, and an empty result treated as a failure rather than as a 0-byte file. */
function cachedEncoder(encodeAt: EncodeAt, format: ExportFormat) {
  const cache = new Map<number, string>();
  return (q: number) => {
    let b64 = cache.get(q);
    if (b64 === undefined) {
      b64 = encodeAt(format, q);
      if (!b64) throw new Error('The encoder returned nothing');
      cache.set(q, b64);
    }
    return b64;
  };
}

/**
 * A JPG has no transparency, so a transparent background is drawn on white before the picture is encoded
 * (Skia would turn the clear pixels black). PNG and WebP keep it.
 */
export function flattenForFormat<T extends { background: string; color: string; bgShape?: string }>(state: T, format: ExportFormat): T {
  if (needsWhiteFill(state.background, format)) return { ...state, background: 'color', color: '#FFFFFF' } as T;
  // Outside a background shape is see-through too.
  const shaped = shapeOf(state.bgShape, state.background) !== 'full';
  return shaped && needsWhiteFill('transparent', format) ? ({ ...state, matte: matteFor(state.background, state.color) } as T) : state;
}

/**
 * The chosen format at the chosen quality, or the highest quality that fits the size limit.
 * PNG is lossless, so it has no quality and ignores the limit.
 */
export function encodeImage(encodeAt: EncodeAt, s: EncodeSettings): { base64: string; info: EncodeInfo } {
  const info: EncodeInfo = { bytes: 0, quality: null, fullBytes: null, missed: null };
  const at = cachedEncoder(encodeAt, s.format);
  if (!EXPORT_FORMATS[s.format].lossy) {
    const b64 = at(100);
    info.bytes = base64Bytes(b64);
    return { base64: b64, info };
  }
  let chosen = s.quality;
  if (s.maxKB) {
    const r = searchQuality((q) => base64Bytes(at(q)), kbToBytes(s.maxKB), {
      start: s.quality,
      floor: Math.min(MIN_QUALITY, s.quality),
    });
    chosen = r.quality;
    if (!r.ok) info.missed = limitMissed(s.maxKB, r.bytes);
  }
  const b64 = at(chosen);
  info.bytes = base64Bytes(b64);
  info.quality = chosen;
  if (chosen < 100) info.fullBytes = base64Bytes(at(100));
  return { base64: b64, info };
}

/**
 * The same result as `encodeImage`, for an export the user can cancel: `beforeEach` runs before every encode
 * attempt, so the caller can let the screen update and stop the work (by throwing) when Cancel is pressed.
 */
export async function encodeImageAsync(
  encodeAt: EncodeAt,
  s: EncodeSettings,
  beforeEach: () => Promise<void> = async () => {},
): Promise<{ base64: string; info: EncodeInfo }> {
  const info: EncodeInfo = { bytes: 0, quality: null, fullBytes: null, missed: null };
  const at = cachedEncoder(encodeAt, s.format);
  await beforeEach();
  if (!EXPORT_FORMATS[s.format].lossy) {
    const b64 = at(100);
    info.bytes = base64Bytes(b64);
    return { base64: b64, info };
  }
  let chosen = s.quality;
  if (s.maxKB) {
    const r = await searchQualityAsync(
      (q) => base64Bytes(at(q)),
      kbToBytes(s.maxKB),
      { start: s.quality, floor: Math.min(MIN_QUALITY, s.quality) },
      beforeEach,
    );
    chosen = r.quality;
    if (!r.ok) info.missed = limitMissed(s.maxKB, r.bytes);
  }
  const b64 = at(chosen);
  info.bytes = base64Bytes(b64);
  info.quality = chosen;
  if (chosen < 100) {
    await beforeEach();
    info.fullBytes = base64Bytes(at(100));
  }
  return { base64: b64, info };
}
