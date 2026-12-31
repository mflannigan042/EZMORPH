import { EXPORT_FORMATS, type ExportFormat } from '../editor/exportFormat.ts';
import { formatBytes } from '../sizes/targetSize.ts';

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Common shapes by name ("4:5"); anything else as a decimal ratio ("3.00:1"). */
export function aspectLabel(w: number, h: number): string {
  if (!(w > 0) || !(h > 0)) return '';
  const d = gcd(Math.round(w), Math.round(h));
  const rw = Math.round(w) / d;
  const rh = Math.round(h) / d;
  if (rw <= 21 && rh <= 21) return `${rw}:${rh}`;
  const ratio = w / h;
  const near = [
    [1, 1],
    [4, 5],
    [5, 4],
    [3, 4],
    [4, 3],
    [2, 3],
    [3, 2],
    [16, 9],
    [9, 16],
  ].find(([a, b]) => Math.abs(a / b - ratio) / ratio < 0.005);
  if (near) return `${near[0]}:${near[1]}`;
  return ratio >= 1 ? `${ratio.toFixed(2)}:1` : `1:${(1 / ratio).toFixed(2)}`;
}

/** The always-visible line under the preview: `1080 × 1350 px · 4:5 · JPG 92% · ≈ 420 KB`. */
export function specLine(i: {
  width: number;
  height: number;
  format: ExportFormat;
  quality: number | null;
  bytes: number | null;
  slides?: number;
  /** The open photo's own size (`4000 × 3000 px`). When the saved size differs, the line gives both. */
  photo?: string;
}): string {
  const slides = i.slides && i.slides > 1 ? i.slides : 1;
  const size = slides > 1 ? `${slides} slides · ${i.width} × ${i.height} px each` : `${i.width} × ${i.height} px`;
  const fmt = EXPORT_FORMATS[i.format];
  const parts = [size, aspectLabel(i.width, i.height), i.quality !== null && fmt.lossy ? `${fmt.label} ${i.quality}%` : fmt.label];
  if (i.bytes !== null) parts.push(`≈ ${formatBytes(i.bytes)}`);
  const line = parts.join(' · ');
  return i.photo && i.photo !== size ? `Photo ${i.photo} · Saves as ${line}` : line;
}

/** How much smaller the new file is than the original: "−85%", "0%" or "+20% larger". */
export function savedLabel(beforeBytes: number, afterBytes: number): string {
  if (!(beforeBytes > 0) || !(afterBytes >= 0)) return '';
  const change = Math.round(((afterBytes - beforeBytes) / beforeBytes) * 100);
  if (change === 0) return '0%';
  return change < 0 ? `−${Math.abs(change)}%` : `+${change}% larger`;
}
