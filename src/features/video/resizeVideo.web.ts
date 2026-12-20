import { MAX_VIDEO_BYTES, type VideoFormat } from './videoRules';
import { VideoProblem, VideoStopped, type MadeVideo, type MakeVideoOptions, type PickedVideo, type VideoInfo, type VideoJob } from './videoTypes';

/**
 * Web: video resizing in the browser with Mediabunny (WebCodecs). The video is read, re-drawn at the new size and
 * written to a new file, all on this device. Nothing is uploaded. Mediabunny is loaded only when this screen needs it.
 */
export const videoToolAvailable = typeof window !== 'undefined' && typeof (globalThis as { VideoEncoder?: unknown }).VideoEncoder !== 'undefined';

const loadMediabunny = () => import('mediabunny');

/** Said when the tool can't run here. */
export const unavailableMessage = 'This browser can’t make videos. Use a current Chrome, Edge or Safari.';

/** What the screen calls the thing that does the work. */
export const deviceWord = 'browser' as 'browser' | 'phone';

/** Biggest video opened here: the result is built in memory. */
export const maxVideoBytes = MAX_VIDEO_BYTES;

/** The browser has no share sheet for files worth offering here; the file downloads instead. */
export const shareVideo: ((url: string) => Promise<void>) | null = null;

/** The browser's file dialog for one video. Must run straight from a click or tap. */
export function pickVideo(): Promise<PickedVideo | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*,.mp4,.m4v,.mov,.webm,.mkv,.3gp';
    input.onchange = () => {
      const file = input.files?.[0];
      resolve(file ? { name: file.name, size: file.size, handle: file } : null);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

async function openInput(video: PickedVideo) {
  const mb = await loadMediabunny();
  return { mb, input: new mb.Input({ source: new mb.BlobSource(video.handle as File), formats: mb.ALL_FORMATS }) };
}

export async function readVideoInfo(video: PickedVideo): Promise<VideoInfo> {
  const { input } = await openInput(video);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new VideoProblem('There is no picture in that file.');
    if (!(await track.canDecode())) throw new VideoProblem('This browser can’t read that kind of video. Try an MP4 or WebM, or a different browser.');
    const [width, height, duration, audio] = await Promise.all([
      track.getDisplayWidth(),
      track.getDisplayHeight(),
      input.computeDuration(),
      input.getPrimaryAudioTrack(),
    ]);
    return { width, height, duration, hasSound: audio !== null };
  } catch (err) {
    if (err instanceof VideoProblem) throw err;
    throw new VideoProblem('That video couldn’t be opened. It may be damaged or in a format this browser can’t read.');
  } finally {
    input.dispose();
  }
}

/** Whether this browser can write the format at this size. MP4 needs an H.264 encoder, which not every browser has. */
export async function canMakeFormat(format: VideoFormat, width: number, height: number): Promise<boolean> {
  if (!videoToolAvailable) return false;
  try {
    const mb = await loadMediabunny();
    if (format === 'mp4') return await mb.canEncodeVideo('avc', { width, height });
    return (await mb.getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], { width, height })) !== null;
  } catch {
    return false;
  }
}

export function makeVideo(video: PickedVideo, options: MakeVideoOptions, onProgress: (fraction: number) => void): VideoJob {
  let cancelNow: () => void = () => {};
  let stopped = false;
  const done = (async (): Promise<MadeVideo> => {
    if (!videoToolAvailable) throw new VideoProblem(unavailableMessage);
    const { mb, input } = await openInput(video);
    try {
      const format = options.format === 'mp4' ? new mb.Mp4OutputFormat() : new mb.WebMOutputFormat();
      const target = new mb.BufferTarget();
      const output = new mb.Output({ format, target });
      const level = { low: mb.QUALITY_LOW, medium: mb.QUALITY_MEDIUM, high: mb.QUALITY_HIGH }[options.quality];
      const conversion = await mb.Conversion.init({
        input,
        output,
        video: {
          width: options.width,
          height: options.height,
          fit: options.fit === 'fill' ? 'fill' : options.fit,
          ...(options.format === 'mp4' ? { codec: 'avc' as const } : {}),
          quality: options.bitrate !== null ? new mb.Quality({ bitrate: options.bitrate }) : level,
        },
        audio: { discard: !options.keepSound },
        ...(options.trim ? { trim: options.trim } : {}),
        showWarnings: false,
      });
      if (!conversion.isValid) {
        const videoLost = conversion.discardedTracks.some((d) => d.track.isVideoTrack() && d.reason === 'no_encodable_target_codec');
        throw new VideoProblem(
          videoLost
            ? options.format === 'mp4'
              ? 'This browser can’t make MP4 videos. Choose WebM, or use Chrome, Edge or Safari.'
              : 'This browser can’t make videos at this size. Try a smaller size or a different browser.'
            : 'That video can’t be made. It may be in a format this browser can’t read.',
        );
      }
      const keptSound =
        options.keepSound && !conversion.discardedTracks.some((d) => d.track.isAudioTrack() && d.reason !== 'discarded_by_user') && conversion.utilizedTracks.some((t) => t.isAudioTrack());
      cancelNow = () => void conversion.cancel();
      if (stopped) throw new VideoStopped();
      conversion.onProgress = (p) => onProgress(Math.min(1, Math.max(0, p)));
      await conversion.execute();
      if (stopped || conversion.state === 'canceled') throw new VideoStopped();
      const buffer = target.buffer;
      if (!buffer || buffer.byteLength === 0) throw new VideoProblem('The video came out empty. Please try again.');
      const mime = options.format === 'mp4' ? 'video/mp4' : 'video/webm';
      const blob = new Blob([buffer], { type: mime });
      return { url: URL.createObjectURL(blob), bytes: blob.size, ext: options.format, keptSound };
    } catch (err) {
      if (stopped || (err instanceof Error && err.name === 'ConversionCanceledError')) throw new VideoStopped();
      throw err;
    } finally {
      input.dispose();
    }
  })();
  return {
    done,
    cancel: () => {
      stopped = true;
      cancelNow();
    },
  };
}

/** Saves the made file through the browser's download. */
export async function saveVideo(url: string, fileName: string): Promise<string> {
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return `Downloaded ${fileName}.`;
}

export function releaseVideo(url: string): void {
  URL.revokeObjectURL(url);
}
