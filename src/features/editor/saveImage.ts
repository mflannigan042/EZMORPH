import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';

export type SaveResult = { saved: boolean; shared: boolean; message: string };

/**
 * iOS and Android: write the JPG to a temporary file, save it to the photo
 * library, then open the share sheet so the user can post it straight away.
 */
export async function saveAndShare(base64: string, fileName: string): Promise<SaveResult> {
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(base64, { encoding: 'base64' });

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
