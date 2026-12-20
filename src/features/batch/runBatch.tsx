import { Skia, type SkImage, type SkTypefaceFontProvider } from '@shopify/react-native-skia';

import type { Background, FitMode } from '@/features/editor/EditorCanvas';
import { START_DOC, editStateFromDoc } from '@/features/editor/doc';
import { EXPORT_FORMATS, type ExportFormat } from '@/features/editor/exportFormat';
import { buildMatrix } from '@/features/editor/looks';
import { encodeImage } from '@/features/export/encodeImage';
import { renderEdit, skiaEncoder } from '@/features/export/render';
import { originalOutputSize } from '@/features/sizes/originalSize';
import { resolvePreset } from '@/features/sizes/resolvePreset';
import { reportError } from '@/lib/monitoring';

import { outputSize } from './batchRules';
import { frameFor } from './frame';
import { runQueue } from './loop';
import { outputName } from './naming';
import type { BatchItem } from './queue';

export type BatchSettings = {
  presetId: string;
  customW: number;
  customH: number;
  fit: FitMode;
  background: Background;
  color: string;
  /** Original size only: scale each photo so its longest side is this many pixels. Null keeps its own pixels. */
  longest: number | null;
  /** A look from the editor's list; 'original' is none. */
  look: string;
  format: ExportFormat;
  quality: number;
  maxKB: number | null;
};

export type BatchOutput = {
  fileName: string;
  base64: string;
  bytes: number;
  /** Set when the file-size limit could not be met. */
  missed: string | null;
};

const UNREADABLE = 'Could not read this photo.';
const FAILED = 'Could not resize this photo. Try a smaller size.';

/** Gives the screen a chance to repaint (and to see Cancel) between photos. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 20));

/** The file's size in bytes, or null when the address can't be read twice. Only used for the totals. */
async function sizeOf(uri: string): Promise<number | null> {
  try {
    return (await (await fetch(uri)).blob()).size;
  } catch {
    return null;
  }
}

/** One photo through the editor's own render and encode code, with every Skia image freed after. */
async function processOne(a: {
  uri: string;
  index: number;
  settings: BatchSettings;
  fonts: SkTypefaceFontProvider | null;
  stamp: string;
}): Promise<{ output: BatchOutput; inBytes: number | null }> {
  const { settings: s } = a;
  const data = await Skia.Data.fromURI(a.uri).catch(() => null);
  let image: SkImage | null = null;
  try {
    image = data ? Skia.Image.MakeImageFromEncoded(data) : null;
  } catch {
    // A file that isn't an image: treated like any other photo that can't be decoded.
  }
  data?.dispose();
  if (!image) throw new Error(UNREADABLE);
  try {
    const inBytes = await sizeOf(a.uri);
    const original =
      s.longest === null
        ? originalOutputSize(image.width(), image.height(), 0, null)
        : outputSize({ kind: 'scale', longest: s.longest }, image.width(), image.height());
    const preset = resolvePreset(s, original);
    // No border: Original size would otherwise shrink every photo inside a frame.
    const doc = { ...START_DOC, ...frameFor(s), look: s.look, padding: 0, shadow: false };
    const state = editStateFromDoc(doc, buildMatrix(doc.look, doc.adj));
    const rendered = await renderEdit({ image, width: preset.width, height: preset.height, state, fonts: a.fonts });
    try {
      const { base64, info } = encodeImage(skiaEncoder(rendered), { format: s.format, quality: s.quality, maxKB: s.maxKB });
      const fileName = outputName({ index: a.index, presetId: preset.id, stamp: a.stamp, ext: EXPORT_FORMATS[s.format].ext });
      return { output: { fileName, base64, bytes: info.bytes, missed: info.missed }, inBytes };
    } finally {
      rendered.dispose();
    }
  } finally {
    image.dispose();
  }
}

/** Runs the queue through the editor's render and encode code, one photo at a time so only one full-size bitmap is in memory. */
export function runBatch(a: {
  items: BatchItem[];
  uris: Record<string, string>;
  settings: BatchSettings;
  fonts: SkTypefaceFontProvider | null;
  stamp: string;
  cancel: { current: boolean };
  skipReason?: () => string;
  onItems: (items: BatchItem[]) => void;
  onOutput: (id: string, out: BatchOutput) => void;
}): Promise<void> {
  return runQueue<BatchOutput>({
    items: a.items,
    cancel: a.cancel,
    process: (item, index) => processOne({ uri: a.uris[item.id], index, settings: a.settings, fonts: a.fonts, stamp: a.stamp }),
    bytesOf: (out) => out.bytes,
    failReason: (err) => {
      reportError(err, 'export', { stage: 'batch' });
      return err instanceof Error && err.message === UNREADABLE ? UNREADABLE : FAILED;
    },
    skipReason: a.skipReason,
    pause: breathe,
    onItems: a.onItems,
    onOutput: a.onOutput,
  });
}
