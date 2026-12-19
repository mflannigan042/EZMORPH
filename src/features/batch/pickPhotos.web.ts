import { toPhotoUri } from '@/features/import/webImport.web';

export type PickedPhoto = { uri: string; name: string };
export type PickResult = { photos: PickedPhoto[]; skipped: string[] };

/** Web: the browser's file dialog with several files allowed. Must run straight from a click or tap. */
export function pickPhotos(limit: number): Promise<PickResult> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,.heic,.heif';
    input.onchange = async () => {
      const photos: PickedPhoto[] = [];
      const skipped: string[] = [];
      const files = [...(input.files ?? [])];
      for (const file of files.slice(0, limit)) {
        try {
          // HEIC is converted to JPG here, like in the editor.
          const { uri } = await toPhotoUri(file);
          photos.push({ uri, name: file.name });
        } catch (err) {
          skipped.push(`${file.name}: ${err instanceof Error ? err.message : 'couldn’t be opened'}`);
        }
      }
      if (files.length > limit) skipped.push(`${files.length - limit} more than the ${limit} photo limit`);
      resolve({ photos, skipped });
    };
    input.oncancel = () => resolve({ photos: [], skipped: [] });
    input.click();
  });
}
