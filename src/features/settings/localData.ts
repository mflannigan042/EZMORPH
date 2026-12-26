import { clearCurrentPhoto } from '@/features/current/currentPhoto';
import { deleteAllProjects, listProjects } from '@/features/projects/store';
import { readLocal, removeLocal, writeLocal } from '@/lib/storage';

import type { ExportFormat } from '../editor/exportFormat';
import { EXPORT_FORMAT_KEY, PREFERENCE_KEYS, parseExportFormat } from './prefs';

/** The format new edits start with (Settings > Default export format). */
export const readDefaultFormat = (): ExportFormat => parseExportFormat(readLocal(EXPORT_FORMAT_KEY));

export const writeDefaultFormat = (format: ExportFormat): void => writeLocal(EXPORT_FORMAT_KEY, format);

/** How many saved projects this user has on this device. */
export async function countLocalProjects(owner: string): Promise<number> {
  return (await listProjects(owner)).length;
}

/**
 * Removes this user's saved projects (and their original photos) from this device, and resets the
 * preferences kept here. The account, plan and sign-in are untouched, and so is the "seen onboarding"
 * flag. Returns how many projects were removed.
 */
export async function deleteLocalData(owner: string): Promise<number> {
  const count = await countLocalProjects(owner);
  await deleteAllProjects(owner);
  clearCurrentPhoto(owner);
  PREFERENCE_KEYS.forEach(removeLocal);
  return count;
}
