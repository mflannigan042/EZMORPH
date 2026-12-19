import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';

import { EXPORT_FORMATS, type ExportFormat } from './exportFormat';

export type SaveResult = { saved: boolean; shared: boolean; message: string };

/**
 * iOS and Android: write the image to a temporary file, save it to the photo
 * library, then open the share sheet so the user can post it straight away.
 */
async function writeTemp(base64: string, fileName: string): Promise<File> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(base64, { encoding: 'base64' });
  return file;
}

/**
 * iOS and Android, carousel: save every slide to the photo library in order
 * (first slide first, so it sorts first when picking photos to post). The
 * share sheet takes one file, so slides are saved rather than shared.
 */
// The format is only used on the web; here each slide's file name already carries it.
export async function saveAndShareMany(
  items: { base64: string; fileName: string }[],
  _format?: ExportFormat,
): Promise<SaveResult> {
  const permission = await requestPermissionsAsync(true);
  if (permission.status !== 'granted') {
    return {
      saved: false,
      shared: false,
      message: 'Turn on photo access for EZMorph in Settings to save carousel slides.',
    };
  }
  for (const item of items) {
    const file = await writeTemp(item.base64, item.fileName);
    await Asset.create(file.uri);
  }
  return { saved: true, shared: false, message: `Saved ${items.length} slides to your photos, in posting order.` };
}

/** iOS and Android, batch: no zip file; every photo goes to the photo library, in order. */
export async function saveZip(items: { base64: string; fileName: string }[], _zipName: string): Promise<SaveResult> {
  const result = await saveAndShareMany(items);
  const n = items.length;
  return {
    ...result,
    message: result.saved
      ? `Saved ${n} ${n === 1 ? 'photo' : 'photos'} to your photos.`
      : 'Turn on photo access for EZMorph in Settings to save these photos.',
  };
}

export async function saveAndShare(base64: string, fileName: string, format: ExportFormat = 'jpg'): Promise<SaveResult> {
  const { mime, uti } = EXPORT_FORMATS[format];
  const file = await writeTemp(base64, fileName);

  let saved = false;
  const permission = await requestPermissionsAsync(true);
  if (permission.status === 'granted') {
    await Asset.create(file.uri);
    saved = true;
  }

  let shared = false;
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: mime, UTI: uti, dialogTitle: 'Share your photo' });
    shared = true;
  }

  return {
    saved,
    shared,
    message: saved
      ? 'Saved to your photos.'
      : 'Photo access is off, so it wasn’t saved to your photos. Turn it on in Settings to save automatically.',
  };
}

export type CopyResult = { copied: boolean; message: string };

/** Copying an image is a web feature (FR-9); on phones the share sheet from Export covers it. */
export function canCopyImage(): boolean {
  return false;
}

export async function copyImage(_pngBase64: Promise<string>): Promise<CopyResult> {
  return { copied: false, message: 'Copying is only available on the web. Use Export to share the photo.' };
}
