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
