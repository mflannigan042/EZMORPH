import { FORMAT_ORDER, type ExportFormat } from '../editor/exportFormat.ts';

/** Where the default export format is kept on this device. */
export const EXPORT_FORMAT_KEY = 'ezmorph.pref.exportFormat';

/** Every preference key that "Delete local data" clears. Not the onboarding flag. */
export const PREFERENCE_KEYS: readonly string[] = [EXPORT_FORMAT_KEY];

/** What a new edit exports as when nothing is saved. */
export const FALLBACK_FORMAT: ExportFormat = 'jpg';

/** A saved value as a format, or JPG when it is missing or not one we export. */
export function parseExportFormat(raw: string | null | undefined): ExportFormat {
  return FORMAT_ORDER.find((f) => f === raw) ?? FALLBACK_FORMAT;
}
