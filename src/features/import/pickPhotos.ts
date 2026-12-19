import * as ImagePicker from 'expo-image-picker';

import { checkSize } from './limits';

export type PickedPhoto = {
  id: string;
  uri: string;
  name: string;
  width: number | null;
  height: number | null;
  /** Why this photo can't be used; null when it can. */
  skipped: string | null;
};

/** Opens the photo library for up to `max` photos. Resolves with none when cancelled. */
export async function pickPhotos(max: number): Promise<PickedPhoto[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: max,
    quality: 1,
  });
  if (result.canceled) return [];
  return result.assets.map((a, i) => {
    const check = checkSize(a.width, a.height);
    return {
      id: `p${i + 1}`,
      uri: a.uri,
      name: a.fileName ?? `Photo ${i + 1}`,
      width: a.width || null,
      height: a.height || null,
      skipped: check.level === 'reject' ? check.message : null,
    };
  });
}
