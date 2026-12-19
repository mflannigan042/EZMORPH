import { makeZipParts } from '../batch/zip';
import { EXPORT_FORMATS, type ExportFormat } from './exportFormat';

export type SaveResult = { saved: boolean; shared: boolean; message: string };

function toBytes(base64: string): Uint8Array<ArrayBuffer> {
  const bytes = atob(base64);
  const buffer = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
  return buffer;
}

function toBlob(base64: string, mime = 'image/jpeg'): Blob {
  return new Blob([toBytes(base64)], { type: mime });
}

/**
 * Web: on phones that support sharing files (most mobile browsers), open the
 * share sheet; everywhere else, download the image.
 */
export async function saveAndShare(base64: string, fileName: string, format: ExportFormat = 'jpg'): Promise<SaveResult> {
  const { mime } = EXPORT_FORMATS[format];
  const blob = toBlob(base64, mime);
  const file = new File([blob], fileName, { type: mime });

  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  if (coarse && nav?.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'EZMorph' });
      return { saved: false, shared: true, message: 'Shared.' };
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return { saved: false, shared: false, message: 'Sharing canceled.' };
      }
      // Fall through to a download.
    }
  }

  download(blob, fileName);
  return { saved: true, shared: false, message: 'Downloaded.' };
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Web, carousel: share all slides at once where the browser can share files,
 * otherwise download them one after another (the browser may ask to allow
 * several downloads).
 */
export async function saveAndShareMany(
  items: { base64: string; fileName: string }[],
  format: ExportFormat = 'jpg',
): Promise<SaveResult> {
  const { mime } = EXPORT_FORMATS[format];
  const files = items.map((i) => new File([toBlob(i.base64, mime)], i.fileName, { type: mime }));

  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  if (coarse && nav?.canShare?.({ files })) {
    try {
      await nav.share({ files, title: 'EZMorph carousel' });
      return { saved: false, shared: true, message: `Shared ${files.length} slides.` };
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        return { saved: false, shared: false, message: 'Sharing canceled.' };
      }
    }
  }

  for (const file of files) {
    download(file, file.name);
    // A short pause keeps browsers from dropping back-to-back downloads.
    await new Promise((r) => setTimeout(r, 250));
  }
  return { saved: true, shared: false, message: `Downloaded ${files.length} slides, numbered in posting order.` };
}

/**
 * Web, batch: every file in one stored zip, downloaded as `zipName`. Each photo is decoded only when it is
 * added and moved into a Blob straight away, so the browser never holds every decoded file at once.
 */
export async function saveZip(items: { base64: string; fileName: string }[], zipName: string): Promise<SaveResult> {
  const parts: Blob[] = [];
  for (const part of makeZipParts(items.map((i) => ({ name: i.fileName, data: () => toBytes(i.base64) })))) {
    parts.push(new Blob([part as Uint8Array<ArrayBuffer>]));
  }
  download(new Blob(parts, { type: 'application/zip' }), zipName);
  return { saved: true, shared: false, message: `Downloaded ${items.length} ${items.length === 1 ? 'photo' : 'photos'} in ${zipName}.` };
}

export type CopyResult = { copied: boolean; message: string };

/** True where the browser can put an image on the clipboard (secure page, ClipboardItem available). */
export function canCopyImage(): boolean {
  return typeof ClipboardItem !== 'undefined' && typeof navigator !== 'undefined' && !!navigator.clipboard?.write;
}

/**
 * Web: copy a PNG to the clipboard. Browsers only accept PNG here, so the caller passes a PNG.
 * It takes the still-rendering image as a promise because the copy must start inside the click, before
 * the render finishes, or Safari and Chrome refuse it.
 */
export async function copyImage(pngBase64: Promise<string>): Promise<CopyResult> {
  try {
    const blob = pngBase64.then((b64) => toBlob(b64, 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return { copied: true, message: 'Copied as a PNG. Paste it into a post or message.' };
  } catch {
    return { copied: false, message: 'Your browser didn’t allow copying. Use Export to save the file.' };
  }
}
