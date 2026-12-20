import type { VideoFit, VideoFormat, VideoQuality } from './videoRules';

/** A video the person chose. `handle` is whatever the platform needs to read it again (a File on the web). */
export type PickedVideo = { name: string; size: number; handle: unknown };

export type VideoInfo = {
  /** Seconds. */
  duration: number;
  /** Size as shown, with rotation applied. */
  width: number;
  height: number;
  hasSound: boolean;
};

export type MakeVideoOptions = {
  width: number;
  height: number;
  fit: VideoFit;
  format: VideoFormat;
  quality: VideoQuality;
  /** When set, the video bitrate (bits per second) that aims at a file-size limit. Overrides `quality`. */
  bitrate: number | null;
  keepSound: boolean;
  /** Seconds. Both null: the whole video. */
  trim: { start: number; end: number } | null;
};

export type MadeVideo = {
  /** A temporary link to the finished file. Release it with `releaseVideo` when it is no longer shown. */
  url: string;
  bytes: number;
  ext: string;
  /** False when the sound was asked for but could not be kept (the video has none, or the browser can't encode it). */
  keptSound: boolean;
  /** The size actually written, when the encoder changed it from what was asked. Phones only. */
  width?: number;
  height?: number;
};

export type VideoJob = {
  done: Promise<MadeVideo>;
  /** Stops the work. `done` then rejects with `VideoStopped`. */
  cancel: () => void;
};

/** Thrown when Stop is pressed. Not an error. */
export class VideoStopped extends Error {
  constructor() {
    super('Stopped');
    this.name = 'VideoStopped';
  }
}

/** A problem the person can act on, worded for the screen. */
export class VideoProblem extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VideoProblem';
  }
}
