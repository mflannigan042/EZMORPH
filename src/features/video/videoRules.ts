/**
 * Rules for the Video screen: output sizes, bitrate for a file-size limit, trim checks and wording. Pure, no imports.
 */

/** Largest video file that is opened in the browser. The result is built in memory, so this keeps a tab alive. */
export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;

/** Largest video file that is opened on a phone. The photo picker copies it into the app first, so it still has a cap. */
export const MAX_VIDEO_BYTES_PHONE = 1024 * 1024 * 1024;

/** "500 MB" or "1 GB", for messages. */
export function formatLimitBytes(bytes: number): string {
  return bytes >= 1024 * 1024 * 1024 ? `${Math.round(bytes / 1024 / 1024 / 1024)} GB` : `${Math.round(bytes / 1024 / 1024)} MB`;
}

/** Longest side of an output video. 3840 is 4K. */
export const MAX_VIDEO_SIDE = 3840;

/** Smallest side of an output video. */
export const MIN_VIDEO_SIDE = 64;

export type VideoFormat = 'mp4' | 'webm';
export const VIDEO_FORMATS: Record<VideoFormat, { label: string; ext: string; mime: string; hint: string }> = {
  mp4: { label: 'MP4', ext: 'mp4', mime: 'video/mp4', hint: 'Plays everywhere and is what most apps ask for.' },
  webm: { label: 'WebM', ext: 'webm', mime: 'video/webm', hint: 'Plays in browsers and most players. Some apps don’t take it.' },
};
export const VIDEO_FORMAT_ORDER: VideoFormat[] = ['mp4', 'webm'];

export type VideoFit = 'cover' | 'contain' | 'fill';

/** Longest-side choices for the "keep shape" mode. */
export const VIDEO_LONGEST_SIDES = [3840, 2560, 1920, 1280, 854, 640] as const;

export type VideoQuality = 'low' | 'medium' | 'high';
export const VIDEO_QUALITIES: Record<VideoQuality, string> = { low: 'Small file', medium: 'Balanced', high: 'Best quality' };
export const VIDEO_QUALITY_ORDER: VideoQuality[] = ['low', 'medium', 'high'];

/** File-size limits offered, in megabytes. Real limits differ by app and plan, so these are only round numbers. */
export const VIDEO_LIMITS_MB = [10, 25, 50, 100] as const;

export type VideoSize =
  | { kind: 'destination'; width: number; height: number }
  /** Keep the video's own shape and scale it so its longest side is `longest` px (null keeps the original size). */
  | { kind: 'scale'; longest: number | null };

/** Video encoders want even sizes. Rounds down to even, never below the minimum. */
export function evenSize(n: number): number {
  const e = Math.floor(n / 2) * 2;
  return Math.max(MIN_VIDEO_SIDE, e);
}

/**
 * Output size in pixels. A destination size is used as given (made even). "Keep shape" scales to the longest side,
 * never above 3840 and never enlarging past the choice. `srcW` and `srcH` are the video's size as it is shown
 * (rotation already applied).
 */
export function videoOutputSize(size: VideoSize, srcW: number, srcH: number): { width: number; height: number; adjusted: boolean } {
  if (size.kind === 'destination') {
    const width = evenSize(Math.min(size.width, MAX_VIDEO_SIDE));
    const height = evenSize(Math.min(size.height, MAX_VIDEO_SIDE));
    return { width, height, adjusted: width !== size.width || height !== size.height };
  }
  const long = Math.max(srcW, srcH);
  const k = Math.min(size.longest ?? long, MAX_VIDEO_SIDE) / long;
  const width = evenSize(Math.round(srcW * k));
  const height = evenSize(Math.round(srcH * k));
  return { width, height, adjusted: false };
}

/** Audio bitrate counted against a file-size limit when the sound is kept (bits per second). */
export const AUDIO_BPS = 96_000;

/** Below this the picture is mostly blocks. A limit that needs less is refused. */
export const MIN_VIDEO_BPS = 150_000;

/**
 * Video bitrate that should keep a file of `seconds` under `maxMB`. A little is kept back for the container.
 * Returns `ok: false` when the limit is too small for this length. The encoder only aims at the number, so the
 * real file can land slightly over; the screen checks the result.
 */
export function bitrateForLimit(maxMB: number, seconds: number, keepSound: boolean): { bps: number; ok: boolean } {
  if (!(seconds > 0)) return { bps: MIN_VIDEO_BPS, ok: false };
  const totalBps = (maxMB * 1024 * 1024 * 8 * 0.94) / seconds;
  const bps = Math.floor(totalBps - (keepSound ? AUDIO_BPS : 0));
  return { bps: Math.max(0, bps), ok: bps >= MIN_VIDEO_BPS };
}

/**
 * Video bitrate for a quality level, for encoders that are told a number instead of a level (Android). About the
 * bits per pixel per frame that the browser encoder's low, medium and high levels use, at 30 frames a second.
 */
export function qualityBitrate(quality: VideoQuality, width: number, height: number): number {
  const bitsPerPixel = { low: 0.06, medium: 0.1, high: 0.16 }[quality];
  return Math.min(40_000_000, Math.max(MIN_VIDEO_BPS, Math.round(width * height * 30 * bitsPerPixel)));
}

/**
 * A limit can ask for more bitrate than the picture needs (a 10 MB limit on a 6-second clip). Cap it at about what
 * the "best quality" setting gives for that many pixels, so a loose limit doesn't make a bigger file than needed.
 */
export function capBitrate(bps: number, width: number, height: number): number {
  return Math.min(bps, Math.round(width * height * 30 * 0.2));
}

/** The trim chosen on the screen, as seconds. `end` null means the end of the video. Returns null when nothing is cut. */
export function trimRange(start: number, end: number | null, duration: number): { start: number; end: number } | null {
  const s = Math.min(Math.max(0, start), Math.max(0, duration));
  const e = end === null ? duration : Math.min(Math.max(end, 0), duration);
  if (s <= 0.05 && e >= duration - 0.05) return null;
  return { start: s, end: e };
}

/** Length of what will be made, in seconds. */
export function trimmedSeconds(start: number, end: number | null, duration: number): number {
  const t = trimRange(start, end, duration);
  return t ? Math.max(0, t.end - t.start) : duration;
}

/** True when the chosen trim leaves less than a tenth of a second. */
export function trimTooShort(start: number, end: number | null, duration: number): boolean {
  return trimmedSeconds(start, end, duration) < 0.1;
}

/** "1:05" or "0:07.5" style time for the screen. */
export function formatClock(seconds: number): string {
  const tenths = Math.round(Math.max(0, seconds) * 10);
  const m = Math.floor(tenths / 600);
  const sec = Math.floor((tenths % 600) / 10);
  const frac = tenths % 10 === 0 ? '' : `.${tenths % 10}`;
  return `${m}:${String(sec).padStart(2, '0')}${frac}`;
}

/** Name for the made file: the original name, the size and the extension. */
export function videoFileName(original: string, width: number, height: number, ext: string): string {
  const base = original.replace(/\.[^./\\]+$/, '').replace(/[^\w .()-]+/g, '').trim().replace(/\s+/g, '-') || 'video';
  return `${base.slice(0, 60)}-${width}x${height}.${ext}`;
}

/** Why a picked file can't be used, or null when it can. */
export function checkVideoFile(file: { name: string; size: number; type: string }, maxBytes: number = MAX_VIDEO_BYTES): string | null {
  const looksVideo = file.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv|3gp|avi)$/i.test(file.name);
  if (!looksVideo) return 'That doesn’t look like a video file.';
  if (file.size === 0) return 'That file is empty.';
  if (file.size > maxBytes) return `That video is over ${formatLimitBytes(maxBytes)}, too big to make here. Trim it first or use a smaller one.`;
  return null;
}

export type VideoOutcome = { bytesIn: number; bytesOut: number; width: number; height: number; seconds: number; limitMB: number | null };

function mb(n: number): string {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

/** One or two sentences about how it went. */
export function describeVideo(o: VideoOutcome): string {
  const parts = [`Done: ${o.width} × ${o.height}, ${formatClock(o.seconds)}, ${mb(o.bytesOut)} (was ${mb(o.bytesIn)}).`];
  if (o.limitMB !== null && o.bytesOut > o.limitMB * 1024 * 1024) {
    parts.push(`It came out a little over ${o.limitMB} MB. Choose a smaller limit, a smaller size or a shorter clip.`);
  }
  return parts.join(' ');
}
