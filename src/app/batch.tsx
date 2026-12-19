import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { IconButton } from '@/components/IconButton';
import { Workspace } from '@/components/layout/Workspace';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SliderRow } from '@/components/SliderRow';
import { Button, Chip, ChipRow, Label } from '@/components/ui';
import { BORDER_COLORS, CUSTOM_MAX, CUSTOM_MIN, KB_LIMITS, SIZE_GROUPS, sizesIn, type SizeGroup } from '@/constants/presets';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { heldBytesExceeded } from '@/features/batch/heldBytes';
import { MAX_BATCH, addToQueue, fromPicked, percentOf, summary, type BatchItem } from '@/features/batch/queue';
import { releaseUri } from '@/features/batch/releaseUri';
import { runBatch, type BatchOutput, type BatchSettings } from '@/features/batch/runBatch';
import { useDropPhotos } from '@/features/batch/useDropPhotos';
import { DEFAULT_QUALITY, EXPORT_FORMATS, FORMAT_ORDER, MIN_QUALITY, type ExportFormat } from '@/features/editor/exportFormat';
import { Card, SizeInput, Swatch, styles as shared } from '@/features/editor/panels/shared';
import { saveAndShare, saveZip } from '@/features/editor/saveImage';
import { savedLabel, specLine } from '@/features/export/spec';
import { pickPhotos, type PickedPhoto } from '@/features/import/pickPhotos';
import { clampPx } from '@/features/sizes/customSize';
import { resolvePreset } from '@/features/sizes/resolvePreset';
import { formatBytes, formatKB } from '@/features/sizes/targetSize';

const STATUS_LABEL: Record<BatchItem['status'], string> = {
  queued: 'Queued',
  working: 'Working',
  done: 'Done',
  failed: 'Failed',
  skipped: 'Skipped',
};

const STATUS_COLOR: Record<BatchItem['status'], string> = {
  queued: Colors.muted,
  working: Colors.cream,
  done: Colors.glow,
  failed: Colors.danger,
  skipped: Colors.muted,
};

const MEMORY_SKIP = 'Not run: memory limit reached';

const START_SETTINGS: BatchSettings = {
  presetId: 'original',
  customW: 1080,
  customH: 1080,
  fit: 'contain',
  background: 'blur',
  color: BORDER_COLORS[0],
  format: 'jpg',
  quality: DEFAULT_QUALITY,
  maxKB: null,
};

const photos = (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'}`;
const formatOf = (fileName: string): ExportFormat =>
  FORMAT_ORDER.find((f) => fileName.endsWith(`.${EXPORT_FORMATS[f].ext}`)) ?? 'jpg';

/** Resize or compress many photos with one set of settings, one photo at a time. Nothing is saved to My images. */
export default function Batch() {
  const router = useRouter();
  const [items, setItems] = useState<BatchItem[]>([]);
  const [uris, setUris] = useState<Record<string, string>>({});
  const [outputs, setOutputs] = useState<Record<string, BatchOutput>>({});
  const [settings, setSettings] = useState<BatchSettings>(START_SETTINGS);
  const [group, setGroup] = useState<SizeGroup>(SIZE_GROUPS[0]);
  const [running, setRunning] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [runTotal, setRunTotal] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [zipName, setZipName] = useState('EZMorph-batch.zip');
  const [confirmClear, setConfirmClear] = useState(false);
  const cancel = useRef(false);
  const seq = useRef(0);
  // What the async picker, the drop and the unmount cleanup need to see as it is now, not as it was at the click.
  const latest = useRef({ items, uris, running });
  useEffect(() => {
    latest.current = { items, uris, running };
  });
  // Leaving the screen stops a run and releases the photos.
  useEffect(
    () => () => {
      cancel.current = true;
      Object.values(latest.current.uris).forEach(releaseUri);
    },
    [],
  );

  // Settings are fixed once a run starts, however a change arrives (a press, the keyboard, a typed size).
  const set = (patch: Partial<BatchSettings>) => {
    if (!running) setSettings((s) => ({ ...s, ...patch }));
  };
  const sum = summary(items);
  const queued = items.filter((i) => i.status === 'queued').length;
  const phase = running ? 'running' : queued > 0 ? 'ready' : sum.done > 0 ? 'finished' : 'empty';
  const isOriginal = settings.presetId === 'original';
  const preset = resolvePreset(settings, null);
  const fmt = EXPORT_FORMATS[settings.format];

  /** Puts picked or dropped photos in the queue. `notOpened` counts dropped files that were never looked at. */
  const ingest = (raw: PickedPhoto[], notOpened = 0) => {
    const now = latest.current;
    if (now.running) {
      raw.forEach((p) => releaseUri(p.uri));
      setNote('Wait for the run to finish, or cancel it, before adding photos.');
      return;
    }
    if (raw.length === 0 && notOpened === 0) return;
    // Results live only in memory. Adding to a finished batch would mix two runs in one ZIP, so it waits for a new batch.
    if (now.items.some((i) => i.status === 'done') && !now.items.some((i) => i.status === 'queued')) {
      raw.forEach((p) => releaseUri(p.uri));
      setNote('Download these results, or start a new batch, before adding more photos.');
      return;
    }
    const picked = raw.map((p) => ({ ...p, id: `b${++seq.current}` }));
    const next = addToQueue(now.items, fromPicked(picked));
    const kept = new Set(next.items.map((i) => i.id));
    picked.filter((p) => !kept.has(p.id)).forEach((p) => releaseUri(p.uri));
    const added = Object.fromEntries(picked.filter((p) => kept.has(p.id) && p.uri).map((p) => [p.id, p.uri]));
    latest.current = { ...now, items: next.items, uris: { ...now.uris, ...added } };
    setItems(next.items);
    setUris((u) => ({ ...u, ...added }));
    const left = next.dropped + notOpened;
    setNote(left > 0 ? `Added ${picked.length - next.dropped}. ${left} didn’t fit: a batch holds up to ${MAX_BATCH}.` : null);
  };

  const dragging = useDropPhotos(ingest, () => MAX_BATCH - latest.current.items.length);

  const add = async () => {
    if (running) return;
    const room = MAX_BATCH - items.length;
    if (room <= 0) {
      setNote(`A batch holds up to ${MAX_BATCH} photos. Start a new batch to add more.`);
      return;
    }
    try {
      ingest(await pickPhotos(room));
    } catch {
      setNote('Couldn’t open your photos. Check photo access in Settings.');
    }
  };

  const run = async () => {
    if (running || queued === 0) return;
    cancel.current = false;
    setStopping(false);
    setRunning(true);
    setRunTotal(queued);
    setNote(null);
    setConfirmClear(false);
    setOutputs({});
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
    setZipName(`EZMorph-batch-${stamp}.zip`);
    let last = items;
    // Finished photos stay in memory as base64 until downloaded, so a long run stops before it holds too much.
    let held = 0;
    let tooMuch = false;
    try {
      await runBatch({
        items,
        uris,
        settings,
        fonts: null,
        stamp,
        cancel,
        skipReason: () => (tooMuch ? MEMORY_SKIP : 'Cancelled'),
        onItems: (next) => {
          last = next;
          setItems(next);
        },
        onOutput: (id, out) => {
          setOutputs((o) => ({ ...o, [id]: out }));
          if (heldBytesExceeded(held, out.bytes)) {
            tooMuch = true;
            cancel.current = true;
          }
          held += out.bytes;
        },
      });
    } finally {
      const end = summary(last);
      setNote(
        last.some((i) => i.reason === MEMORY_SKIP)
          ? `Stopped at ${photos(end.done)}: results are using a lot of memory. Download these, then start another batch.`
          : cancel.current && !tooMuch
            ? `Cancelled. ${photos(end.done)} ${end.done === 1 ? 'is' : 'are'} done and ready to download.`
            : end.failed > 0
              ? `${photos(end.failed)} failed. The reasons are in the list.`
              : null,
      );
      setRunning(false);
    }
  };

  const doneFiles = () =>
    items.flatMap((i) => (i.status === 'done' && outputs[i.id] ? [{ base64: outputs[i.id].base64, fileName: outputs[i.id].fileName }] : []));

  const saveAll = async () => {
    setConfirmClear(false);
    try {
      setNote((await saveZip(doneFiles(), zipName)).message);
    } catch {
      setNote('The files couldn’t be saved. Try again.');
    }
  };

  const saveOne = async (id: string) => {
    const out = outputs[id];
    if (!out) return;
    try {
      setNote((await saveAndShare(out.base64, out.fileName, formatOf(out.fileName))).message);
    } catch {
      setNote('That file couldn’t be saved. Try again.');
    }
  };

  const reset = () => {
    // Results live only in memory, so the first tap on a finished batch asks for a second.
    if (phase === 'finished' && !confirmClear) {
      setConfirmClear(true);
      setNote('Results aren’t saved anywhere else. Download them first if you want to keep them.');
      return;
    }
    Object.values(uris).forEach(releaseUri);
    setConfirmClear(false);
    setItems([]);
    setUris({});
    setOutputs({});
    setRunTotal(0);
    setNote(null);
  };

  const stop = () => {
    cancel.current = true;
    setStopping(true);
  };

  const web = Platform.OS === 'web';
  const status = dragging
    ? 'Drop photos to add them'
    : phase === 'running'
      ? stopping
        ? 'Stopping after this photo'
        : `Working on photo ${Math.min(runTotal, runTotal - queued)} of ${runTotal}`
      : note;

  const spec = isOriginal
    ? `Each photo’s own size · ${fmt.lossy ? `${fmt.label} ${settings.quality}%` : fmt.label}`
    : specLine({ width: preset.width, height: preset.height, format: settings.format, quality: settings.quality, bytes: null });

  const actions =
    phase === 'running' ? (
      <Button label="Cancel" variant="secondary" onPress={stop} />
    ) : phase === 'ready' ? (
      <>
        <PrimaryButton label={`Run on ${photos(queued)}`} icon="batch" onPress={run} />
        <Button label="Add photos" variant="secondary" onPress={add} />
      </>
    ) : phase === 'finished' ? (
      <>
        <PrimaryButton label={web ? 'Download all (ZIP)' : 'Save all to Photos'} icon="download" onPress={saveAll} />
        <Button label={confirmClear ? 'Tap again to clear results' : 'Start a new batch'} variant="secondary" onPress={reset} />
      </>
    ) : (
      <>
        <PrimaryButton label="Add photos" icon="upload" onPress={add} />
        {items.length > 0 ? <Button label="Start a new batch" variant="secondary" onPress={reset} /> : null}
      </>
    );

  return (
    <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
      <Workspace
        title="Batch"
        active="batch"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
        headerRight={null}
        renderCanvas={(box) => (
          <PhotoList box={box} items={items} uris={uris} outputs={outputs} runTotal={runTotal} onSave={saveOne} web={web} />
        )}
        specBar={
          <View>
            <Text style={styles.spec} accessibilityLiveRegion="polite" numberOfLines={2}>
              {settings.maxKB && fmt.lossy ? `${spec} · under ${formatKB(settings.maxKB)}` : spec}
            </Text>
            {/* A live region, so a screen reader hears progress and failures, which no other text announces. */}
            {status ? (
              <Text style={styles.statusLine} accessibilityLiveRegion="polite">
                {status}
              </Text>
            ) : null}
          </View>
        }
        panel={
          <View aria-disabled={running} style={running ? styles.locked : undefined}>
            <Card title="Size">
              <ChipRow>
                <Chip
                  label="Original size"
                  sublabel="Each photo’s own"
                  selected={isOriginal}
                  onPress={() => set({ presetId: 'original' })}
                />
              </ChipRow>
              <ChipRow style={shared.gapTop}>
                {SIZE_GROUPS.map((g) => (
                  <Chip key={g} label={g} selected={g === group} onPress={() => !running && setGroup(g)} />
                ))}
              </ChipRow>
              <ChipRow style={shared.gapTop}>
                {sizesIn(group).map((p) => (
                  <Chip
                    key={p.id}
                    label={p.short}
                    sublabel={`${p.width}×${p.height}`}
                    selected={p.id === settings.presetId}
                    onPress={() => set({ presetId: p.id })}
                  />
                ))}
                <Chip
                  label="Custom"
                  sublabel={`${settings.customW}×${settings.customH}`}
                  selected={settings.presetId === 'custom'}
                  onPress={() => set({ presetId: 'custom' })}
                />
              </ChipRow>
              {isOriginal ? (
                <Text style={[shared.hint, styles.hint]}>
                  Original size keeps each photo’s own pixels, so Batch works as a bulk compressor. Photos over 17 megapixels are scaled down
                  to 17 MP.
                </Text>
              ) : null}
              {settings.presetId === 'custom' ? (
                <>
                  <View style={[shared.row, shared.gapTop, { alignItems: 'flex-end' }]}>
                    <SizeInput
                      label="Width"
                      valuePx={settings.customW}
                      unit="px"
                      dpi={300}
                      onCommit={(px) => set({ customW: clampPx(px) })}
                    />
                    <Text style={shared.times}>×</Text>
                    <SizeInput
                      label="Height"
                      valuePx={settings.customH}
                      unit="px"
                      dpi={300}
                      onCommit={(px) => set({ customH: clampPx(px) })}
                    />
                  </View>
                  <Text style={[shared.hint, styles.hint]}>
                    Each side can be {CUSTOM_MIN} to {CUSTOM_MAX} px.
                  </Text>
                </>
              ) : null}
            </Card>
  
            {isOriginal ? null : (
              <Card title="Photo fit">
                <View style={shared.row}>
                  <Chip label="Fit" selected={settings.fit === 'contain'} onPress={() => set({ fit: 'contain' })} />
                  <Chip label="Fill" selected={settings.fit === 'cover'} onPress={() => set({ fit: 'cover' })} />
                </View>
                {settings.fit === 'contain' ? (
                  <>
                    <Label style={shared.gapTop}>Background</Label>
                    <View style={shared.row}>
                      <Chip label="Blur" selected={settings.background === 'blur'} onPress={() => set({ background: 'blur' })} />
                      <Chip label="Color" selected={settings.background === 'color'} onPress={() => set({ background: 'color' })} />
                    </View>
                    {settings.background === 'color' ? (
                      <View style={[shared.row, shared.gapTop]}>
                        {BORDER_COLORS.map((c) => (
                          <Swatch
                            key={c}
                            color={c}
                            label="Background color"
                            selected={settings.color === c}
                            onPress={() => set({ color: c })}
                          />
                        ))}
                      </View>
                    ) : null}
                  </>
                ) : null}
              </Card>
            )}
  
            <Card title="Format">
              <ChipRow>
                {FORMAT_ORDER.map((f) => (
                  <Chip key={f} label={EXPORT_FORMATS[f].label} selected={settings.format === f} onPress={() => set({ format: f })} />
                ))}
              </ChipRow>
              {fmt.lossy ? (
                <>
                  <SliderRow
                    label="Quality"
                    value={settings.quality}
                    min={MIN_QUALITY}
                    max={100}
                    unit="%"
                    onChange={(v) => set({ quality: Math.round(v) })}
                  />
                  <Label style={shared.gapTop}>File size</Label>
                  <ChipRow>
                    <Chip label="No limit" selected={settings.maxKB === null} onPress={() => set({ maxKB: null })} />
                    {KB_LIMITS.map((k) => (
                      <Chip key={k} label={`Under ${formatKB(k)}`} selected={settings.maxKB === k} onPress={() => set({ maxKB: k })} />
                    ))}
                  </ChipRow>
                  <Text style={[shared.hint, styles.hint]}>
                    A KB here is 1,024 bytes. With a limit, quality drops only as far as needed.
                  </Text>
                </>
              ) : (
                <Text style={[shared.hint, styles.hint]}>
                  PNG keeps every pixel, so it has no quality setting and can’t be squeezed under a file-size limit.
                </Text>
              )}
            </Card>
          </View>
        }
        actions={actions}
      />
    </SafeAreaView>
  );
}

/** The queue as a grid of photos, with progress above it while a run is going or finished. */
function PhotoList({
  box,
  items,
  uris,
  outputs,
  runTotal,
  onSave,
  web,
}: {
  box: { w: number; h: number };
  items: BatchItem[];
  uris: Record<string, string>;
  outputs: Record<string, BatchOutput>;
  /** Photos the last run started with, which leaves out any the picker already skipped. */
  runTotal: number;
  onSave: (id: string) => void;
  web: boolean;
}) {
  const s = summary(items);
  const gap = Spacing.md;
  const pad = Spacing.lg;
  const cols = Math.max(2, Math.floor((box.w - 2 * pad + gap) / (150 + gap)));
  const tileW = Math.floor((box.w - 2 * pad - gap * (cols - 1)) / cols);
  const started = s.processed > 0 || items.some((i) => i.status === 'working');
  const percent = percentOf(s.processed, runTotal);
  const gained = s.inBytes - s.outBytes;

  if (items.length === 0) {
    return (
      <View style={styles.empty}>
        <Icon name="batch" size={32} color={Colors.muted} />
        <Text style={styles.emptyText}>
          {web ? `Drop up to ${MAX_BATCH} photos here, or choose them, then` : `Add up to ${MAX_BATCH} photos, then`} resize or compress
          them all with the same settings. Photos stay on this device.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ height: box.h }} contentContainerStyle={{ padding: pad, gap }}>
      {started ? (
        <View style={styles.progress}>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Batch progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={`${s.processed} of ${runTotal} processed`}
            style={styles.track}>
            <View style={[styles.fill, { width: `${percent}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {s.processed} of {runTotal} processed
            {s.done > 0 && s.inBytes > 0
              ? ` · ${gained >= 0 ? `Saved ${formatBytes(gained)}` : `Grew by ${formatBytes(-gained)}`} (${savedLabel(s.inBytes, s.outBytes)})`
              : ''}
          </Text>
        </View>
      ) : null}
      <View style={[styles.grid, { gap }]}>
        {items.map((item) => (
          <Tile key={item.id} item={item} uri={uris[item.id]} out={outputs[item.id]} width={tileW} onSave={() => onSave(item.id)} />
        ))}
      </View>
    </ScrollView>
  );
}

function Tile({
  item,
  uri,
  out,
  width,
  onSave,
}: {
  item: BatchItem;
  uri: string | undefined;
  out: BatchOutput | undefined;
  width: number;
  onSave: () => void;
}) {
  const sizes =
    item.status === 'done' && item.outBytes !== null
      ? item.inBytes !== null
        ? `${formatBytes(item.inBytes)} to ${formatBytes(item.outBytes)}`
        : formatBytes(item.outBytes)
      : null;
  return (
    <View style={[styles.tile, { width }]}>
      <View style={[styles.thumb, { height: Math.round(width * 0.62) }]}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
        ) : (
          <Icon name="images" size={24} color={Colors.muted} />
        )}
      </View>
      <Text numberOfLines={1} style={styles.name}>
        {item.name}
      </Text>
      <View style={styles.statusRow}>
        <Text style={[styles.status, { color: STATUS_COLOR[item.status] }]}>{STATUS_LABEL[item.status]}</Text>
        {item.status === 'done' && out ? <IconButton icon="download" label={`Download ${out.fileName}`} onPress={onSave} /> : null}
      </View>
      {sizes ? <Text style={[styles.detail, { color: Colors.glow }]}>{sizes}</Text> : null}
      {item.reason ? <Text style={styles.detail}>{item.reason}</Text> : null}
      {out?.missed ? <Text style={styles.detail}>{out.missed}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Colors.ink },
  spec: {
    color: Colors.muted,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  statusLine: { color: Colors.muted, fontSize: 13, textAlign: 'center', paddingBottom: Spacing.sm, paddingHorizontal: Spacing.lg },
  locked: { opacity: 0.5, pointerEvents: 'none' },
  hint: { paddingBottom: 0, marginTop: Spacing.sm, lineHeight: 18 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  emptyText: { color: Colors.muted, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 360 },
  progress: { gap: Spacing.sm },
  track: { height: 8, borderRadius: 4, backgroundColor: Colors.raised, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: Colors.emberHot },
  progressText: { color: Colors.cream, fontSize: 13, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: {
    backgroundColor: Colors.panel,
    borderRadius: Radius.tile,
    borderWidth: 1,
    borderColor: Colors.line,
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  thumb: {
    borderRadius: Radius.md,
    backgroundColor: Colors.ink,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: Colors.cream, fontSize: 13, fontWeight: '600' },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  status: { fontSize: 12, fontWeight: '700' },
  detail: { color: Colors.muted, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
});
