import type { ExportFormat } from '@/features/editor/exportFormat';

import type { BatchSaver } from './saveBatch';
import { zipStore, type ZipEntry } from './zip';

function bytesOf(base64: string): Uint8Array {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Web: the photos are collected into one ZIP file and downloaded at the end. Nothing is uploaded. */
export function createBatchSaver(_format: ExportFormat): BatchSaver {
  const entries: ZipEntry[] = [];
  return {
    async add(item) {
      entries.push({ name: item.fileName, data: bytesOf(item.base64) });
    },
    async finish() {
      if (entries.length === 0) return { saved: false, shared: false, message: 'Nothing to save.' };
      const stamp = new Date().toISOString().slice(0, 10);
      const zip = zipStore(entries);
      const blob = new Blob([zip as BlobPart], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `EZMorph-batch-${stamp}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return {
        saved: true,
        shared: false,
        message: `Downloaded EZMorph-batch-${stamp}.zip with ${entries.length} ${entries.length === 1 ? 'photo' : 'photos'}.`,
      };
    },
  };
}
