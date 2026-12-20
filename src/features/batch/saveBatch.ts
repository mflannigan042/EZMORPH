import { saveAndShareMany, type SaveResult } from '@/features/editor/saveImage';
import type { ExportFormat } from '@/features/editor/exportFormat';

export type BatchSaver = {
  /** Saves one finished photo. Phones save each to the photo library as it is made. */
  add: (item: { base64: string; fileName: string }) => Promise<void>;
  /** Called once at the end; says what happened. */
  finish: () => Promise<SaveResult>;
};

/** iOS and Android: every photo goes to the photo library as soon as it is made, so memory stays small. */
export function createBatchSaver(_format: ExportFormat): BatchSaver {
  let count = 0;
  return {
    async add(item) {
      const r = await saveAndShareMany([item]);
      if (!r.saved) throw new Error(r.message);
      count++;
    },
    async finish() {
      return { saved: count > 0, shared: false, message: `Saved ${count} ${count === 1 ? 'photo' : 'photos'} to your photos.` };
    },
  };
}
