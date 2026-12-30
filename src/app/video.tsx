import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '@/components/IconButton';
import { AppFrame } from '@/components/layout/AppFrame';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SliderRow } from '@/components/SliderRow';
import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { SIZE_PRESETS, type SizePreset } from '@/constants/presets';
import { Colors, MaxContentWidth, Spacing, Type } from '@/constants/theme';
import { useKept } from '@/features/current/useKept';
import { SizePicker } from '@/features/sizes/SizePicker';
import { VideoPlayer } from '@/features/video/VideoPlayer';
import {
  canMakeFormat,
  deviceWord,
  makeVideo,
  maxVideoBytes,
  pickVideo,
  readVideoInfo,
  releaseVideo,
  saveVideo,
  shareVideo,
  unavailableMessage,
  videoToolAvailable,
} from '@/features/video/resizeVideo';
import {
  VIDEO_FORMATS,
  VIDEO_FORMAT_ORDER,
  VIDEO_LIMITS_MB,
  VIDEO_LONGEST_SIDES,
  VIDEO_QUALITIES,
  VIDEO_QUALITY_ORDER,
  bitrateForLimit,
  capBitrate,
  checkVideoFile,
  describeVideo,
  formatClock,
  formatLimitBytes,
  trimRange,
  trimTooShort,
  trimmedSeconds,
  videoFileName,
  videoOutputSize,
  type VideoFit,
  type VideoFormat,
  type VideoQuality,
  type VideoSize,
} from '@/features/video/videoRules';
import { VideoProblem, VideoStopped, type PickedVideo, type VideoInfo, type VideoJob } from '@/features/video/videoTypes';
import { track } from '@/lib/analytics';
import { reportError } from '@/lib/monitoring';

type Mode = 'destination' | 'scale';
type Made = { url: string; fileName: string; width: number; height: number; summary: string };

/** Phones only make MP4, so a format the device can't write is left out of the list instead of greyed out. */
const hideUnsupported = deviceWord !== 'browser';
const share = shareVideo;

// A video being made carries on while another page is open, so the job lives outside the screen.
let job: VideoJob | null = null;
const holdJob = (next: VideoJob | null) => {
  job = next;
};

/**
 * Video: pick one video, choose a destination size (or keep its shape), trim it, and make a new file at that size.
 * Runs in the browser on this device and never uploads. Phones: not built yet, the screen says so.
 */
export default function Video() {
  const router = useRouter();
  const [video, setVideo] = useKept<PickedVideo | null>('video.video', null);
  const [info, setInfo] = useKept<VideoInfo | null>('video.info', null);
  const [mode, setMode] = useKept<Mode>('video.mode', 'destination');
  const [preset, setPreset] = useKept<SizePreset>('video.preset', SIZE_PRESETS[0]);
  const [longest, setLongest] = useKept<number | null>('video.longest', 1280);
  const [fit, setFit] = useKept<VideoFit>('video.fit', 'cover');
  const [format, setFormat] = useKept<VideoFormat>('video.format', 'mp4');
  const [quality, setQuality] = useKept<VideoQuality>('video.quality', 'medium');
  const [limitMB, setLimitMB] = useKept<number | null>('video.limitMB', null);
  const [keepSound, setKeepSound] = useKept('video.keepSound', true);
  const [start, setStart] = useKept('video.start', 0);
  const [end, setEnd] = useKept<number | null>('video.end', null);
  const [support, setSupport] = useState<Record<VideoFormat, boolean> | null>(null);
  const [busy, setBusy] = useKept('video.busy', false);
  const [progress, setProgress] = useKept('video.progress', 0);
  const [status, setStatus] = useKept<string | null>('video.status', null);
  const [made, setMade] = useKept<Made | null>('video.made', null);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const clearMade = () => {
    if (made) releaseVideo(made.url);
    setMade(null);
  };

  const size: VideoSize = mode === 'destination' ? { kind: 'destination', width: preset.width, height: preset.height } : { kind: 'scale', longest };
  const out = useMemo(() => (info ? videoOutputSize(size, info.width, info.height) : null), [info, mode, preset, longest]); // eslint-disable-line react-hooks/exhaustive-deps
  const duration = info?.duration ?? 0;
  const seconds = info ? trimmedSeconds(start, end, duration) : 0;
  const sound = !!info?.hasSound && keepSound;
  const limit = limitMB !== null && info ? bitrateForLimit(limitMB, seconds, sound) : null;

  // Which formats this browser can write at the chosen size. MP4 needs an H.264 encoder, which not every browser has.
  useEffect(() => {
    if (!out) return;
    let alive = true;
    void Promise.all([canMakeFormat('mp4', out.width, out.height), canMakeFormat('webm', out.width, out.height)]).then(([mp4, webm]) => {
      if (!alive) return;
      setSupport({ mp4, webm });
      setFormat((f) => (f === 'mp4' && !mp4 && webm ? 'webm' : f === 'webm' && !webm && mp4 ? 'mp4' : f));
    });
    return () => {
      alive = false;
    };
  }, [out?.width, out?.height]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async () => {
    setStatus(null);
    try {
      const picked = await pickVideo();
      if (!picked) return;
      const bad = checkVideoFile({ name: picked.name, size: picked.size, type: '' }, maxVideoBytes);
      if (bad) {
        setStatus(bad);
        return;
      }
      setStatus('Reading the video…');
      const i = await readVideoInfo(picked);
      clearMade();
      setVideo(picked);
      setInfo(i);
      setStart(0);
      setEnd(null);
      setStatus(null);
    } catch (err) {
      if (err instanceof VideoProblem) setStatus(err.message);
      else {
        reportError(err, 'storage', { step: 'video-open' });
        setStatus('That video couldn’t be opened. Please try another.');
      }
    }
  };

  const run = async () => {
    if (busy || !video || !info || !out) return;
    if (limit && !limit.ok) return;
    clearMade();
    setBusy(true);
    setProgress(0);
    setStatus(null);
    const trim = trimRange(start, end, duration);
    const j = makeVideo(
      video,
      {
        width: out.width,
        height: out.height,
        fit,
        format,
        quality,
        bitrate: limit ? capBitrate(limit.bps, out.width, out.height) : null,
        keepSound: sound,
        trim,
      },
      setProgress,
    );
    holdJob(j);
    try {
      const r = await j.done;
      const w = r.width ?? out.width;
      const h = r.height ?? out.height;
      const fileName = videoFileName(video.name, w, h, r.ext);
      const summary = describeVideo({ bytesIn: video.size, bytesOut: r.bytes, width: w, height: h, seconds, limitMB });
      const soundNote = info.hasSound && keepSound && !r.keptSound ? ` The sound couldn’t be kept on this ${deviceWord}.` : '';
      const sizeNote = w !== out.width || h !== out.height ? ` This ${deviceWord} couldn’t make exactly ${out.width} × ${out.height}, so it made ${w} × ${h}.` : '';
      setMade({ url: r.url, fileName, width: w, height: h, summary: summary + sizeNote + soundNote });
      track('tool_export', { tool: 'video', format: r.ext, ok: true });
    } catch (err) {
      if (err instanceof VideoStopped) setStatus('Stopped. Nothing was made.');
      else if (err instanceof VideoProblem) setStatus(err.message);
      else {
        reportError(err, 'export', { stage: 'video' });
        track('tool_export', { tool: 'video', format, ok: false });
        setStatus('The video couldn’t be made. Try a smaller size, a shorter clip or WebM.');
      }
    } finally {
      holdJob(null);
      setBusy(false);
    }
  };

  const header = (
    <View style={styles.head}>
      <IconButton icon="back" label="Back" onPress={back} />
      <Text style={styles.title} accessibilityRole="header">
        Video
      </Text>
    </View>
  );

  if (!videoToolAvailable) {
    return (
      <AppFrame active="video">
        <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
          {header}
          <View style={styles.body}>
            <Text style={styles.note}>{unavailableMessage}</Text>
          </View>
        </SafeAreaView>
      </AppFrame>
    );
  }

  const makeLabel = busy ? `Making video… ${Math.round(progress * 100)}%` : 'Make video';
  const blocked = !video || !info || (limit !== null && !limit.ok) || trimTooShort(start, end, duration) || support?.[format] === false;

  return (
    <AppFrame active="video">
      <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
        {header}
        <ScrollView contentContainerStyle={styles.body}>
          <Text style={styles.note}>
            Resize a video for a platform, trim it and shrink the file. It is made on this device and never uploaded.
          </Text>

          <Label>1. Video</Label>
          <View style={styles.row}>
            <Button label={video ? 'Choose another video' : 'Choose a video'} variant="secondary" onPress={choose} disabled={busy} />
          </View>
          <Text style={styles.hint}>
            {video && info
              ? `${video.name} · ${info.width} × ${info.height} · ${formatClock(info.duration)} · ${(video.size / 1024 / 1024).toFixed(1)} MB${info.hasSound ? '' : ' · no sound'}`
              : `Nothing chosen yet. MP4, MOV, WebM or similar, up to ${formatLimitBytes(maxVideoBytes)}.`}
          </Text>

          {info ? (
            <>
              <Label style={styles.gap}>2. Trim (optional)</Label>
              <SliderRow
                label="Start"
                value={start}
                min={0}
                max={Math.max(0.1, duration)}
                step={0.1}
                format={formatClock}
                onChange={(v) => {
                  setStart(v);
                  if (end !== null && v >= end) setEnd(null);
                }}
              />
              <SliderRow label="End" value={end ?? duration} min={0} max={Math.max(0.1, duration)} step={0.1} format={formatClock} onChange={(v) => setEnd(v >= duration - 0.05 ? null : v)} />
              <Text style={styles.hint}>
                {trimTooShort(start, end, duration) ? 'Move the start before the end.' : `The new video is ${formatClock(seconds)} long.`}
              </Text>

              <Label style={styles.gap}>3. Size</Label>
              <ChipRow>
                <Chip label="Pick a destination" selected={mode === 'destination'} onPress={() => setMode('destination')} />
                <Chip label="Keep the video’s shape" selected={mode === 'scale'} onPress={() => setMode('scale')} />
              </ChipRow>
              {mode === 'destination' ? (
                <>
                  <SizePicker selectedId={preset.id} onSelect={setPreset} />
                  <Label style={styles.gap}>How the video fits</Label>
                  <ChipRow>
                    <Chip label="Fill frame" selected={fit === 'cover'} onPress={() => setFit('cover')} />
                    <Chip label="No crop" selected={fit === 'contain'} onPress={() => setFit('contain')} />
                    <Chip label="Stretch" selected={fit === 'fill'} onPress={() => setFit('fill')} />
                  </ChipRow>
                  <Text style={styles.hint}>
                    {fit === 'cover' ? 'The video fills the frame and the edges that don’t fit are cut off.' : fit === 'contain' ? 'The whole video is kept, with black bars where it doesn’t fill the frame.' : 'The video is stretched to fill the frame, which changes its shape.'}
                  </Text>
                </>
              ) : (
                <>
                  <Label>Longest side</Label>
                  <ChipRow>
                    <Chip label="Original" selected={longest === null} onPress={() => setLongest(null)} />
                    {VIDEO_LONGEST_SIDES.map((n) => (
                      <Chip key={n} label={`${n} px`} selected={longest === n} onPress={() => setLongest(n)} />
                    ))}
                  </ChipRow>
                </>
              )}
              {out ? (
                <Text style={styles.hint}>
                  The new video will be {out.width} × {out.height}.{out.adjusted ? ' Video sizes must be even numbers, so this is one pixel smaller than listed.' : ''}
                </Text>
              ) : null}

              <Label style={styles.gap}>4. File</Label>
              <ChipRow>
                {VIDEO_FORMAT_ORDER.filter((f) => !(hideUnsupported && support?.[f] === false)).map((f) => (
                  <Chip key={f} label={VIDEO_FORMATS[f].label} sublabel={support?.[f] === false ? `Not in this ${deviceWord}` : undefined} selected={format === f} onPress={() => setFormat(f)} />
                ))}
              </ChipRow>
              <Text style={styles.hint}>
                {support?.[format] === false
                  ? format === 'mp4'
                    ? `This ${deviceWord} can’t make MP4 (it has no H.264 encoder). Choose WebM, or use Chrome, Edge or Safari.`
                    : `This ${deviceWord} can’t make this size of WebM.`
                  : VIDEO_FORMATS[format].hint}
              </Text>
              <Label>Quality</Label>
              <ChipRow>
                {VIDEO_QUALITY_ORDER.map((q) => (
                  <Chip key={q} label={VIDEO_QUALITIES[q]} selected={limitMB === null && quality === q} onPress={() => { setLimitMB(null); setQuality(q); }} />
                ))}
              </ChipRow>
              <Label style={styles.gap}>Or keep the file under</Label>
              <ChipRow>
                <Chip label="No limit" selected={limitMB === null} onPress={() => setLimitMB(null)} />
                {VIDEO_LIMITS_MB.map((m) => (
                  <Chip key={m} label={`${m} MB`} selected={limitMB === m} onPress={() => setLimitMB(m)} />
                ))}
              </ChipRow>
              {limit && !limit.ok ? (
                <Text style={styles.warn} accessibilityLiveRegion="polite">
                  {limitMB} MB is too small for {formatClock(seconds)} of video. Choose a bigger limit or trim it shorter.
                </Text>
              ) : limitMB !== null ? (
                <Text style={styles.hint}>The file is aimed at {limitMB} MB. It can land a little over, and the result says so.</Text>
              ) : null}
              {info.hasSound ? (
                <ChipRow style={styles.gap}>
                  <Chip label="Keep the sound" selected={keepSound} onPress={() => setKeepSound(true)} />
                  <Chip label="No sound" selected={!keepSound} onPress={() => setKeepSound(false)} />
                </ChipRow>
              ) : null}

              <View style={styles.go}>
                <PrimaryButton label={makeLabel} onPress={run} disabled={busy || blocked} />
                {busy ? <Chip label="Stop" selected={false} action onPress={() => job?.cancel()} /> : null}
              </View>
              <Text style={styles.hint}>Keep this screen open while it works. Long or large videos take a while.</Text>
            </>
          ) : null}

          {/* Mounted from the first render, so a screen reader announces text that appears inside it. */}
          <View role="status" aria-live="polite">
            {status ? <Text style={styles.status}>{status}</Text> : null}
          </View>

          {made ? (
            <View style={styles.result}>
              <View role="status" aria-live="polite">
                <Text style={styles.status}>{made.summary}</Text>
              </View>
              <VideoPlayer uri={made.url} width={made.width} height={made.height} />
              <View style={styles.go}>
                <Button
                  label={deviceWord === 'browser' ? 'Download video' : 'Save video'}
                  variant="secondary"
                  onPress={() => {
                    saveVideo(made.url, made.fileName).then(setStatus, (err) => {
                      if (err instanceof VideoProblem) setStatus(err.message);
                      else {
                        reportError(err, 'storage', { step: 'video-save' });
                        setStatus('The video couldn’t be saved. Please try again.');
                      }
                    });
                  }}
                />
                {share ? (
                  <Chip
                    label="Share"
                    selected={false}
                    action
                    onPress={() => {
                      share(made.url).catch((err) => {
                        if (err instanceof VideoProblem) setStatus(err.message);
                        else {
                          reportError(err, 'storage', { step: 'video-share' });
                          setStatus('The video couldn’t be shared. Please try again.');
                        }
                      });
                    }}
                  />
                ) : null}
              </View>
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </AppFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.ink },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm },
  title: { ...Type.title, color: Colors.cream },
  body: { padding: Spacing.lg, width: '100%', maxWidth: MaxContentWidth + 160, alignSelf: 'center', paddingBottom: Spacing.xxl },
  note: { color: Colors.muted, fontSize: 16, lineHeight: 23, paddingBottom: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  gap: { marginTop: Spacing.lg },
  hint: { color: Colors.muted, fontSize: 14, paddingVertical: Spacing.sm },
  warn: { color: Colors.cream, fontSize: 15, lineHeight: 22, paddingVertical: Spacing.sm },
  go: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.xl, flexWrap: 'wrap' },
  status: { color: Colors.cream, fontSize: 16, lineHeight: 23, paddingTop: Spacing.sm },
  result: { marginTop: Spacing.lg, gap: Spacing.sm },
});
