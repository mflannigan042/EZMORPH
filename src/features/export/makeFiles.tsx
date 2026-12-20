import type { SkImage, SkTypefaceFontProvider } from '@shopify/react-native-skia';

import type { SizePreset } from '@/constants/presets';
import type { EditState } from '@/features/editor/EditorCanvas';
import { ExportCanceled, ExportError } from '@/features/editor/exportErrors';
import { EXPORT_FORMATS } from '@/features/editor/exportFormat';

import { encodeImageAsync, flattenForFormat, type EncodeSettings } from './encodeImage';
import { renderEdit, renderSlide, skiaEncoder } from './render';

export type ExportFiles = {
  items: { base64: string; fileName: string }[];
  /** Size, quality and full-quality size of the last file (every slide of a carousel is made the same way). */
  info: { bytes: number; quality: number | null; fullBytes: number | null };
  /** Every file together, in bytes. */
  total: number;
  /** "Could not get under …" when the size limit could not be met, else null. */
  missed: string | null;
  /** A transparent background was filled with white because the format (JPG) can't hold it. */
  whiteFilled: boolean;
};

/**
 * Draws the edit at the preset's exact pixel size and makes the file or files (one per slide), without saving.
 * Export saves the result; Check file size only reports it. `checkpoint` runs between the steps, so the screen
 * can update and the caller can stop the work by throwing `ExportCanceled`. A failure comes back as an
 * `ExportError` that says which step it was (drawing or making the file).
 */
export async function makeExportFiles(a: {
  image: SkImage;
  preset: SizePreset;
  slides: number;
  state: EditState;
  fonts: SkTypefaceFontProvider | null;
  settings: EncodeSettings;
  /** Timestamp used in the file names. */
  stamp: string;
  checkpoint: () => Promise<void>;
}): Promise<ExportFiles> {
  const { image, preset, slides, fonts, settings, stamp, checkpoint } = a;
  const fmt = EXPORT_FORMATS[settings.format];
  const state = flattenForFormat(a.state, settings.format);
  const items: ExportFiles['items'] = [];
  let info: ExportFiles['info'] = { bytes: 0, quality: null, fullBytes: null };
  let total = 0;
  let missed: string | null = null;

  // One slide at a time at its own size, so memory stays at one slide's worth.
  for (let i = 0; i < slides; i++) {
    await checkpoint();
    let drawn: SkImage;
    try {
      drawn =
        slides > 1
          ? await renderSlide({ image, width: preset.width, height: preset.height, state, fonts, index: i, fullWidth: preset.width * slides })
          : await renderEdit({ image, width: preset.width, height: preset.height, state, fonts });
    } catch (err) {
      throw new ExportError('draw', err);
    }
    let made;
    try {
      made = await encodeImageAsync(skiaEncoder(drawn), settings, checkpoint);
    } catch (err) {
      throw err instanceof ExportCanceled ? err : new ExportError('encode', err);
    }
    info = made.info;
    total += made.info.bytes;
    if (made.info.missed) missed = made.info.missed;
    const part = slides > 1 ? `-${String(i + 1).padStart(2, '0')}of${slides}` : '';
    items.push({ base64: made.base64, fileName: `EZMorph-${preset.id}-${stamp}${part}.${fmt.ext}` });
  }
  await checkpoint();
  return { items, info, total, missed, whiteFilled: state !== a.state };
}
