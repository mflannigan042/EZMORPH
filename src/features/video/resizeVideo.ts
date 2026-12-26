import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { MAX_VIDEO_BYTES_PHONE, qualityBitrate, type VideoFormat } from './videoRules';
import { VideoProblem, VideoStopped, type MadeVideo, type MakeVideoOptions, type PickedVideo, type VideoInfo, type VideoJob } from './videoTypes';

/**
 * Android: video resizing with the app's own native module (`modules/ezmorph-video`, Android Media3 Transformer).
 * The video is read, redrawn at the new size and written as an H.264 MP4 on the phone. Nothing is uploaded.
 * Other phones (iPhone, or an Android build without the module): `videoToolAvailable` is false and the screen says so.
 */
type Native = {
  probe(uri: string): Promise<{ width: number; height: number; durationMs: number; hasAudio: boolean }>;
  transform(
    uri: string,
    options: { width: number; height: number; fit: string; bitrate: number; keepSound: boolean; trimStart: number; trimEnd: number },
  ): Promise<{ uri: string; bytes: number; width: number; height: number }>;
  cancel(): void;
  saveToMovies(path: string, name: string): Promise<string>;
  addListener(event: 'onProgress', listener: (e: { progress: number }) => void): { remove(): void };
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('EzmorphVideo') : null;

export const videoToolAvailable = native !== null;

/** Said when the tool can't run here. */
export const unavailableMessage =
  Platform.OS === 'ios'
    ? 'Video resizing is on the web and on Android. The iPhone app gets it later. Photos, Batch edit and Collage work here.'
    : 'This build of EZMorph can’t resize video. Install the latest version of the app.';

/** What the screen calls the thing that does the work. */
export const deviceWord = 'phone' as 'browser' | 'phone';

/** Biggest video opened here. */
export const maxVideoBytes = MAX_VIDEO_BYTES_PHONE;

/** The phone's share sheet (Files, Drive, messaging apps). */
export const shareVideo: ((url: string) => Promise<void>) | null = async (url) => {
  if (!(await Sharing.isAvailableAsync())) throw new VideoProblem('Sharing isn’t available on this phone.');
  await Sharing.shareAsync(url, { mimeType: 'video/mp4', dialogTitle: 'Share your video' });
};

/** The phone's photo picker, videos only. */
export async function pickVideo(): Promise<PickedVideo | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsMultipleSelection: false, quality: 1 });
  if (result.canceled || result.assets.length === 0) return null;
  const a = result.assets[0];
  // Android doesn't always report the size of a picked video, so read it from the copy the picker made.
  let size = a.fileSize ?? 0;
  if (size <= 0) {
    try {
      size = new File(a.uri).size ?? 0;
    } catch {
      size = 0;
    }
  }
  return { name: a.fileName ?? 'video.mp4', size, handle: a.uri };
}

export async function readVideoInfo(video: PickedVideo): Promise<VideoInfo> {
  if (!native) throw new VideoProblem(unavailableMessage);
  try {
    const p = await native.probe(video.handle as string);
    return { width: p.width, height: p.height, duration: p.durationMs / 1000, hasSound: p.hasAudio };
  } catch {
    throw new VideoProblem('That video couldn’t be opened. It may be damaged or in a format this phone can’t read.');
  }
}

/** Phones write MP4 (H.264). WebM isn't offered. */
export async function canMakeFormat(format: VideoFormat, _width: number, _height: number): Promise<boolean> {
  return native !== null && format === 'mp4';
}

export function makeVideo(video: PickedVideo, options: MakeVideoOptions, onProgress: (fraction: number) => void): VideoJob {
  let stopped = false;
  const done = (async (): Promise<MadeVideo> => {
    if (!native) throw new VideoProblem(unavailableMessage);
    const sub = native.addListener('onProgress', (e) => onProgress(Math.min(1, Math.max(0, e.progress))));
    try {
      const r = await native.transform(video.handle as string, {
        width: options.width,
        height: options.height,
        fit: options.fit,
        bitrate: options.bitrate ?? qualityBitrate(options.quality, options.width, options.height),
        keepSound: options.keepSound,
        trimStart: options.trim?.start ?? 0,
        trimEnd: options.trim?.end ?? 0,
      });
      if (stopped) throw new VideoStopped();
      return { url: r.uri, bytes: r.bytes, ext: 'mp4', keptSound: options.keepSound, width: r.width, height: r.height };
    } catch (err) {
      if (stopped || (err as { code?: string } | null)?.code === 'ERR_CANCELED') throw new VideoStopped();
      throw err;
    } finally {
      sub.remove();
    }
  })();
  return {
    done,
    cancel: () => {
      stopped = true;
      native?.cancel();
    },
  };
}

/** Saves the made file to Movies/EZMorph (Android 10 and later). Older Android: the share sheet is the way. */
export async function saveVideo(url: string, fileName: string): Promise<string> {
  if (!native) throw new VideoProblem(unavailableMessage);
  try {
    const where = await native.saveToMovies(url, fileName);
    return `Saved to ${where} on this phone.`;
  } catch (err) {
    if ((err as { code?: string } | null)?.code === 'ERR_UNSUPPORTED') {
      throw new VideoProblem('This Android version can’t save here. Use Share, then choose Files or Drive.');
    }
    throw err;
  }
}

/** Removes the temporary file. */
export function releaseVideo(url: string): void {
  try {
    const file = new File(url);
    if (file.exists) file.delete();
  } catch {
    // The file may already be gone; nothing to do.
  }
}
