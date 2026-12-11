import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';

export type SaveResult = { saved: boolean; shared: boolean; message: string };

/**
 * iOS and Android: write the JPG to a temporary file, save it to the photo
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
export async function saveAndShareMany(items: { base64: string; fileName: string }[]): Promise<SaveResult> {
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

export async function saveAndShare(base64: string, fileName: string): Promise<SaveResult> {
  const file = await writeTemp(base64, fileName);

  let saved = false;
  const permission = await requestPermissionsAsync(true);
  if (permission.status === 'granted') {
    await Asset.create(file.uri);
    saved = true;
  }

  let shared = false;
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: 'Share your photo' });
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
