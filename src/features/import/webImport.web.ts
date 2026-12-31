import { useCallback, useEffect, useRef, useState } from 'react';

import { nameFromFile } from '../projects/name';
import { checkSize, isHeic, isSupportedPhoto, readImageSize, UNSUPPORTED_MESSAGE } from './limits';

/** Bytes read from the start of a file to find its size. A JPEG's size can sit after long EXIF data. */
const HEADER_BYTES = 1 << 20;

/** Throws an Error whose message is meant for the user. */
export async function toPhotoUri(file: File): Promise<{ uri: string; warning: string | null }> {
  if (!isSupportedPhoto(file.name, file.type)) throw new Error(UNSUPPORTED_MESSAGE);

  let blob: Blob = file;
  if (isHeic(file.name, file.type)) {
    try {
      // Skia can't decode HEIC, and most browsers can't either, so convert it first. Loaded only when needed.
      const { default: heic2any } = await import('heic2any');
      const out = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
      blob = Array.isArray(out) ? out[0] : out;
    } catch {
      throw new Error('That HEIC photo couldn’t be converted. Export it as a JPG from your phone and try again.');
    }
  }

  const size = readImageSize(new Uint8Array(await blob.slice(0, HEADER_BYTES).arrayBuffer()));
  const check = size ? checkSize(size.width, size.height) : ({ level: 'ok' } as const);
  if (check.level === 'reject') throw new Error(check.message);
  return { uri: URL.createObjectURL(blob), warning: check.level === 'warn' ? check.message : null };
}

const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false;

/**
 * Web only: opens photos dropped on the page, pasted from the clipboard or
 * chosen with `choose()`. `onPhoto` gets a blob URL, a size warning when
 * there is one, and a name from the file; `onFail` gets a message for the user.
 */
export function useWebImport(
  onPhoto: (uri: string, warning: string | null, name?: string) => Promise<void>,
  onFail: (message: string) => void,
) {
  const [dragging, setDragging] = useState(false);
  const latest = useRef({ onPhoto, onFail });
  useEffect(() => {
    latest.current = { onPhoto, onFail };
  });

  const handle = useCallback(async (file: File) => {
    try {
      const { uri, warning } = await toPhotoUri(file);
      await latest.current.onPhoto(uri, warning, nameFromFile(file.name));
    } catch (err) {
      latest.current.onFail(err instanceof Error ? err.message : 'That photo couldn’t be opened.');
    }
  }, []);

  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer?.files[0];
      if (file) void handle(file);
    };
    const paste = (e: ClipboardEvent) => {
      // Pasting text into a field is not ours; only a copied picture is.
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      void handle(file);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('paste', paste);
    };
  }, [handle]);

  /** Opens the browser's file dialog. Must run straight from a click or tap. */
  const choose = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,.heic,.heif';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) void handle(file);
    };
    input.click();
  }, [handle]);

  return { dragging, choose };
}
