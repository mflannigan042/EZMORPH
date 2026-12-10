export type SaveResult = { saved: boolean; shared: boolean; message: string };

function toBlob(base64: string): Blob {
  const bytes = atob(base64);
  const buffer = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
  return new Blob([buffer], { type: 'image/jpeg' });
}

/**
 * Web: on phones that support sharing files (most mobile browsers), open the
 * share sheet; everywhere else, download the JPG.
 */
export async function saveAndShare(base64: string, fileName: string): Promise<SaveResult> {
  const blob = toBlob(base64);
  const file = new File([blob], fileName, { type: 'image/jpeg' });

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

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return { saved: true, shared: false, message: 'Downloaded.' };
}
