import * as ImagePicker from 'expo-image-picker';

import { checkSize } from '@/features/import/limits';

export type PickedPhoto = { uri: string; name: string };
export type PickResult = { photos: PickedPhoto[]; skipped: string[] };

/** iOS and Android: the phone's photo picker with several photos selected at once. */
export async function pickPhotos(limit: number): Promise<PickResult> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    quality: 1,
  });
  const photos: PickedPhoto[] = [];
  const skipped: string[] = [];
  if (result.canceled) return { photos, skipped };
  result.assets.slice(0, limit).forEach((a, i) => {
    const name = a.fileName ?? `photo-${i + 1}`;
    if (checkSize(a.width, a.height).level === 'reject') skipped.push(`${name} is too large`);
    else photos.push({ uri: a.uri, name });
  });
  return { photos, skipped };
}
