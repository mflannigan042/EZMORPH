import { EXPORT_FORMATS, MIN_QUALITY, type ExportFormat } from '../editor/exportFormat.ts';
import { base64Bytes, formatBytes, formatKB, kbToBytes, searchQuality } from '../sizes/targetSize.ts';

export type EncodeSettings = { format: ExportFormat; quality: number; maxKB: number | null };

export type EncodeInfo = {
  bytes: number;
  quality: number | null;
  fullBytes: number | null;
  /** Set when the file-size limit could not be met, with the message to show. */
  missed: string | null;
};

/**
 * The chosen format at the chosen quality, or the highest quality that fits the size limit.
 * PNG is lossless, so it has no quality and ignores the limit.
 */
export function encodeImage(
  encodeAt: (format: ExportFormat, quality: number) => string,
  s: EncodeSettings,
): { base64: string; info: EncodeInfo } {
  const info: EncodeInfo = { bytes: 0, quality: null, fullBytes: null, missed: null };
  if (!EXPORT_FORMATS[s.format].lossy) {
    const b64 = encodeAt(s.format, 100);
    info.bytes = base64Bytes(b64);
    return { base64: b64, info };
  }
  const cache = new Map<number, string>();
  const at = (q: number) => {
    const b64 = cache.get(q) ?? encodeAt(s.format, q);
    cache.set(q, b64);
    return b64;
  };
  let chosen = s.quality;
  if (s.maxKB) {
    const r = searchQuality((q) => base64Bytes(at(q)), kbToBytes(s.maxKB), {
      start: s.quality,
      floor: Math.min(MIN_QUALITY, s.quality),
    });
    chosen = r.quality;
    if (!r.ok) {
      info.missed = `Could not get under ${formatKB(s.maxKB)} at this size. The smallest was ${formatBytes(r.bytes)}. Choose a smaller size to go lower.`;
    }
  }
  const b64 = at(chosen);
  info.bytes = base64Bytes(b64);
  info.quality = chosen;
  if (chosen < 100) info.fullBytes = base64Bytes(at(100));
  return { base64: b64, info };
}
