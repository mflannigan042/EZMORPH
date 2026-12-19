import { toPhotoUri } from './webImport.web';
import type { PickedPhoto } from './pickPhotos';

/** Opens the browser's file dialog for several photos. Must run straight from a click or tap. */
export function pickPhotos(_max: number): Promise<PickedPhoto[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,.heic,.heif';
    // A cancelled dialog fires `cancel` and no `change`; without it this would never resolve.
    input.oncancel = () => resolve([]);
    input.onchange = async () => {
      const files = [...(input.files ?? [])];
      resolve(
        await Promise.all(
          files.map(async (file, i): Promise<PickedPhoto> => {
            const id = `p${i + 1}`;
            try {
              const { uri } = await toPhotoUri(file);
              return { id, uri, name: file.name, width: null, height: null, skipped: null };
            } catch (err) {
              const skipped = err instanceof Error ? err.message : 'That photo couldn’t be opened.';
              return { id, uri: '', name: file.name, width: null, height: null, skipped };
            }
          }),
        ),
      );
    };
    input.click();
  });
}
