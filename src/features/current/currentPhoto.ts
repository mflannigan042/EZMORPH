import { readLocal, removeLocal, writeLocal } from '@/lib/storage';

import type { Doc } from '../editor/doc';

/**
 * The photo being worked on: the last one that opened successfully. It stays current across every tool and
 * page until another one opens. Its ID is kept on the device (so a reload finds it); the latest edits are also
 * held in memory, because the project's own save runs a moment after the change.
 */
const keyFor = (owner: string) => `ezmorph.current.${owner}`;
let edits: { owner: string; id: string; doc: Doc } | null = null;

export const readCurrentPhoto = (owner: string | null): string | null => (owner ? readLocal(keyFor(owner)) : null);

export function setCurrentPhoto(owner: string, id: string, doc: Doc): void {
  edits = { owner, id, doc };
  if (readLocal(keyFor(owner)) !== id) writeLocal(keyFor(owner), id);
}

export function currentEdits(owner: string, id: string): Doc | null {
  return edits && edits.owner === owner && edits.id === id ? edits.doc : null;
}

/** Forgets the current photo. With `id`, only if that is the current one (it was deleted). */
export function clearCurrentPhoto(owner: string, id?: string): void {
  if (id !== undefined && readLocal(keyFor(owner)) !== id) return;
  edits = null;
  removeLocal(keyFor(owner));
}
