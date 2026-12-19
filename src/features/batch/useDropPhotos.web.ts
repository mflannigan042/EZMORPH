import { useEffect, useRef, useState } from 'react';

import type { PickedPhoto } from '../import/pickPhotos';
import { toPhotoUri } from '../import/webImport.web';

const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;

/**
 * Web: photos dropped anywhere on the page. `room()` says how many more the batch can take; the rest are not
 * opened (HEIC conversion is slow) and are reported as `notOpened`. Returns whether a file is being dragged over.
 * The listeners run first and stop the event, so a screen under this one does not also open the drop.
 */
export function useDropPhotos(
  onDrop: (photos: PickedPhoto[], notOpened: number) => void,
  room: () => number,
): boolean {
  const [dragging, setDragging] = useState(false);
  const latest = useRef({ onDrop, room });
  useEffect(() => {
    latest.current = { onDrop, room };
  });

  useEffect(() => {
    const open = async (files: File[]) => {
      const take = files.slice(0, Math.max(0, latest.current.room()));
      const photos: PickedPhoto[] = [];
      // One at a time: converting many HEIC photos together can run a tab out of memory.
      for (const [i, file] of take.entries()) {
        const id = `d${i + 1}`;
        try {
          const { uri } = await toPhotoUri(file);
          photos.push({ id, uri, name: file.name, width: null, height: null, skipped: null });
        } catch (err) {
          const skipped = err instanceof Error ? err.message : 'That photo couldn’t be opened.';
          photos.push({ id, uri: '', name: file.name, width: null, height: null, skipped });
        }
      }
      latest.current.onDrop(photos, files.length - take.length);
    };
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setDragging(false);
      const files = [...(e.dataTransfer?.files ?? [])];
      if (files.length > 0) void open(files);
    };
    window.addEventListener('dragover', over, true);
    window.addEventListener('dragleave', leave, true);
    window.addEventListener('drop', drop, true);
    return () => {
      window.removeEventListener('dragover', over, true);
      window.removeEventListener('dragleave', leave, true);
      window.removeEventListener('drop', drop, true);
    };
  }, []);

  return dragging;
}
