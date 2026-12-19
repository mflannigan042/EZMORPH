import { toPhotoUri } from './webImport.web';
import type { PickedPhoto } from './pickPhotos';

/** Opens the browser's file dialog for several photos. Must run straight from a click or tap. */
export function pickPhotos(max: number): Promise<PickedPhoto[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,.heic,.heif';
    // A cancelled dialog fires `cancel` and no `change`; without it this would never resolve.
    input.oncancel = () => resolve([]);
    input.onchange = async () => {
      const out: PickedPhoto[] = [];
      // One at a time, and only as many as fit: a HEIC conversion of every selected file at once can run a tab out of memory.
      // The extras stay in the list, unconverted, so the caller's cap still counts them as left out.
      for (const [i, file] of [...(input.files ?? [])].entries()) {
        const id = `p${i + 1}`;
        if (i >= max) {
          out.push({ id, uri: '', name: file.name, width: null, height: null, skipped: 'That is more photos than fit here.' });
          continue;
        }
        try {
          const { uri } = await toPhotoUri(file);
          out.push({ id, uri, name: file.name, width: null, height: null, skipped: null });
        } catch (err) {
          const skipped = err instanceof Error ? err.message : 'That photo couldn’t be opened.';
          out.push({ id, uri: '', name: file.name, width: null, height: null, skipped });
        }
      }
      resolve(out);
    };
    input.click();
  });
}
