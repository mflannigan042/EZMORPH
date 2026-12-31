import { Directory, File, Paths } from 'expo-file-system';

import { newProjectId, type LoadedProject, type NewProject, type ProjectMeta, type ProjectUpdate } from './types';

/**
 * iOS and Android: each project is a folder in the app's documents
 * directory, holding a copy of the original photo and `project.json`
 * (settings, label and a small preview). Nothing is uploaded. Folders sit
 * under the owner's user ID so people sharing a phone never see each
 * other's projects.
 *
 *   documents/projects/<uid>/<projectId>/photo.<ext>
 *   documents/projects/<uid>/<projectId>/project.json
 */
type ProjectFile = { meta: ProjectMeta; doc: unknown; photo: string };

const ownerDir = (owner: string) => new Directory(Paths.document, 'projects', owner);
const projectDir = (owner: string, id: string) => new Directory(Paths.document, 'projects', owner, id);

async function readProjectFile(dir: Directory): Promise<ProjectFile | null> {
  const file = new File(dir, 'project.json');
  if (!file.exists) return null;
  try {
    return JSON.parse(await file.text()) as ProjectFile;
  } catch {
    return null;
  }
}

async function writeProjectFile(dir: Directory, data: ProjectFile): Promise<void> {
  // Write a new file, then swap it in, so a crash mid-save never leaves a broken project.
  const temp = new File(dir, 'project.json.tmp');
  if (temp.exists) temp.delete();
  temp.create();
  await temp.write(JSON.stringify(data));
  const file = new File(dir, 'project.json');
  if (file.exists) file.delete();
  temp.move(file);
}

function extensionOf(uri: string): string {
  const match = /\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(uri);
  return match ? match[1].toLowerCase() : 'jpg';
}

export async function listProjects(owner: string): Promise<ProjectMeta[]> {
  const root = ownerDir(owner);
  if (!root.exists) return [];
  const found = await Promise.all(
    root
      .list()
      .filter((entry): entry is Directory => entry instanceof Directory)
      .map((dir) => readProjectFile(dir)),
  );
  return found
    .filter((p): p is ProjectFile => p !== null)
    .map((p) => p.meta)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function createProject(owner: string, sourceUri: string, update: NewProject): Promise<LoadedProject> {
  const now = Date.now();
  const meta: ProjectMeta = {
    id: newProjectId(),
    createdAt: now,
    updatedAt: now,
    thumb: update.thumb ?? null,
    label: update.label ?? '',
    ...(update.name ? { name: update.name } : {}),
  };
  const dir = projectDir(owner, meta.id);
  dir.create({ intermediates: true, idempotent: true });
  try {
    // The picker's copy lives in a cache folder the system may clear; keep our own.
    const photo = new File(dir, `photo.${extensionOf(sourceUri)}`);
    new File(sourceUri).copy(photo);
    await writeProjectFile(dir, { meta, doc: update.doc, photo: photo.name });
    return { meta, doc: update.doc, imageUri: photo.uri };
  } catch (e) {
    if (dir.exists) dir.delete();
    throw e;
  }
}

/** Saves the edit. Resolves false when the project no longer exists (deleted meanwhile), so nothing was saved. */
export async function saveProject(owner: string, id: string, update: ProjectUpdate): Promise<boolean> {
  const dir = projectDir(owner, id);
  if (!dir.exists) return false;
  const current = await readProjectFile(dir);
  if (!current) return false;
  await writeProjectFile(dir, {
    ...current,
    doc: update.doc,
    meta: {
      ...current.meta,
      updatedAt: Date.now(),
      thumb: update.thumb === undefined ? current.meta.thumb : update.thumb,
      label: update.label ?? current.meta.label,
      exportedAt: update.exportedAt ?? current.meta.exportedAt,
    },
  });
  return true;
}

export async function loadProject(owner: string, id: string): Promise<LoadedProject | null> {
  const dir = projectDir(owner, id);
  if (!dir.exists) return null;
  const data = await readProjectFile(dir);
  if (!data) return null;
  const photo = new File(dir, data.photo);
  if (!photo.exists) return null;
  return { meta: data.meta, doc: data.doc, imageUri: photo.uri };
}

export async function deleteProject(owner: string, id: string): Promise<void> {
  const dir = projectDir(owner, id);
  if (dir.exists) dir.delete();
}

/** Removes every project saved by this user on this device (used when the account is deleted). */
export async function deleteAllProjects(owner: string): Promise<void> {
  const root = ownerDir(owner);
  if (root.exists) root.delete();
}
