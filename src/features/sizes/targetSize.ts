export type SizeSearch = {
  quality: number;
  bytes: number;
  /** True when the file fits the limit. */
  ok: boolean;
};

/** Bytes in a base64 string, without decoding it. */
export function base64Bytes(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return (b64.length * 3) / 4 - pad;
}

/**
 * Lowers JPEG quality in steps until the file fits `maxBytes`.
 * `encode` returns the size in bytes at a quality (percent).
 * If even the lowest quality is too big, returns that result with ok=false so the app can say so.
 */
export function searchQuality(
  encode: (quality: number) => number,
  maxBytes: number,
  { start = 92, step = 8, floor = 40 }: { start?: number; step?: number; floor?: number } = {},
): SizeSearch {
  if (maxBytes <= 0) throw new Error('maxBytes must be greater than zero');
  if (step <= 0) throw new Error('step must be greater than zero');
  let quality = Math.max(floor, Math.min(100, start));
  for (;;) {
    const bytes = encode(quality);
    if (bytes <= maxBytes) return { quality, bytes, ok: true };
    if (quality <= floor) return { quality, bytes, ok: false };
    quality = Math.max(floor, quality - step);
  }
}

/**
 * The same search as `searchQuality`, for an `encode` that does real work: `beforeEach` runs before every
 * attempt, so the caller can let the screen update and stop the search (by throwing) when the user cancels.
 */
export async function searchQualityAsync(
  encode: (quality: number) => number,
  maxBytes: number,
  { start = 92, step = 8, floor = 40 }: { start?: number; step?: number; floor?: number } = {},
  beforeEach: () => Promise<void> = async () => {},
): Promise<SizeSearch> {
  if (maxBytes <= 0) throw new Error('maxBytes must be greater than zero');
  if (step <= 0) throw new Error('step must be greater than zero');
  let quality = Math.max(floor, Math.min(100, start));
  for (;;) {
    await beforeEach();
    const bytes = encode(quality);
    if (bytes <= maxBytes) return { quality, bytes, ok: true };
    if (quality <= floor) return { quality, bytes, ok: false };
    quality = Math.max(floor, quality - step);
  }
}

/** A "KB" in EZMorph is 1,024 bytes, so "100 KB" means at most 102,400 bytes and "1 MB" is 1,024 KB. */
export const BYTES_PER_KB = 1024;

export const kbToBytes = (kb: number): number => kb * BYTES_PER_KB;

/** A limit in KB as shown to people: 100 -> "100 KB", 1024 -> "1 MB". */
export function formatKB(kb: number): string {
  return kb >= 1024 ? `${kb / 1024} MB` : `${kb} KB`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export const MIN_CUSTOM_KB = 10;
export const MAX_CUSTOM_KB = 20_480;

/** A typed limit in KB, or null when it isn't a whole number from 10 to 20,480 (20 MB). */
export function parseCustomKB(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,5}$/.test(t)) return null;
  const n = Number(t);
  return n >= MIN_CUSTOM_KB && n <= MAX_CUSTOM_KB ? n : null;
}

/** "412 KB at quality 76. Full quality would be 1.90 MB." for the status line after an export. */
export function describeExport(args: { bytes: number; quality: number | null; fullBytes: number | null }): string {
  const { bytes, quality, fullBytes } = args;
  let text = formatBytes(bytes);
  if (quality !== null) text += ` at quality ${quality}`;
  text += '.';
  if (fullBytes !== null && fullBytes > bytes) text += ` Full quality would be ${formatBytes(fullBytes)}.`;
  return text;
}

/**
 * What a size check tells the user before anything is saved: the file's pixels and format, its size, and
 * whether it meets the limit. `total` is the size of every file together for a carousel.
 */
export function describeEstimate(args: {
  width: number;
  height: number;
  slides: number;
  format: string;
  bytes: number;
  quality: number | null;
  fullBytes: number | null;
  total: number;
  limitKB: number | null;
  missed: boolean;
}): string {
  const { width, height, slides, format, bytes, quality, fullBytes, total, limitKB, missed } = args;
  const px = `${width.toLocaleString('en-US')} × ${height.toLocaleString('en-US')} px`;
  const what = slides > 1 ? `${slides} ${format} files of ${px} each` : `a ${px} ${format}`;
  const sizeText = slides > 1 ? `${formatBytes(total)} in all` : describeExport({ bytes, quality, fullBytes });
  const limit =
    limitKB === null ? '' : missed ? ` That is over your ${formatKB(limitKB)} limit; choose a smaller size to go lower.` : ` That fits under ${formatKB(limitKB)}.`;
  return `This would save ${what}, ${sizeText}${slides > 1 ? '.' : ''}${limit} Nothing was saved.`;
}
