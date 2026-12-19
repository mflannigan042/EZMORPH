import { VideoProblem, type MadeVideo, type MakeVideoOptions, type PickedVideo, type VideoInfo, type VideoJob } from './videoTypes';
import type { VideoFormat } from './videoRules';

/**
 * Phones: video resizing is not built yet (the web app has it). The Android version needs a native module; see
 * docs/FEATURES.md. These stubs keep the screen compiling and say so plainly if they are ever reached.
 */
const NOT_YET = 'Video resizing works in the web app for now. It is not on the phone apps yet.';

export const videoToolAvailable = false;

export async function pickVideo(): Promise<PickedVideo | null> {
  throw new VideoProblem(NOT_YET);
}

export async function readVideoInfo(_video: PickedVideo): Promise<VideoInfo> {
  throw new VideoProblem(NOT_YET);
}

export async function canMakeFormat(_format: VideoFormat, _width: number, _height: number): Promise<boolean> {
  return false;
}

export function makeVideo(_video: PickedVideo, _options: MakeVideoOptions, _onProgress: (fraction: number) => void): VideoJob {
  return { done: Promise.reject(new VideoProblem(NOT_YET)) as Promise<MadeVideo>, cancel: () => {} };
}

export function downloadVideo(_url: string, _fileName: string): void {}

export function releaseVideo(_url: string): void {}
