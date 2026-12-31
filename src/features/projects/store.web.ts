import { newProjectId, type LoadedProject, type NewProject, type ProjectMeta, type ProjectUpdate } from './types';

/**
 * Web: projects live in this browser's IndexedDB, one record per project
 * plus the original photo as a Blob. Nothing is uploaded. Each record is
 * tagged with its owner's user ID so people sharing a browser never see
 * each other's projects.
 */
const DB_NAME = 'ezmorph';
const DB_VERSION = 1;
const PROJECTS = 'projects';
const IMAGES = 'images';

type ProjectRecord = { owner: string; meta: ProjectMeta; doc: unknown };

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('This browser can’t save projects.'));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS);
        if (!db.objectStoreNames.contains(IMAGES)) db.createObjectStore(IMAGES);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const key = (owner: string, id: string) => `${owner}/${id}`;

export async function listProjects(owner: string): Promise<ProjectMeta[]> {
  const db = await openDb();
  const records = (await done(db.transaction(PROJECTS).objectStore(PROJECTS).getAll())) as ProjectRecord[];
  return records
    .filter((r) => r.owner === owner)
    .map((r) => r.meta)
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function createProject(owner: string, sourceUri: string, update: NewProject): Promise<LoadedProject> {
  const blob = await (await fetch(sourceUri)).blob();
  const now = Date.now();
  const meta: ProjectMeta = {
    id: newProjectId(),
    createdAt: now,
    updatedAt: now,
    thumb: update.thumb ?? null,
    label: update.label ?? '',
    ...(update.name ? { name: update.name } : {}),
  };
  const db = await openDb();
  const tx = db.transaction([PROJECTS, IMAGES], 'readwrite');
  tx.objectStore(IMAGES).put(blob, key(owner, meta.id));
  tx.objectStore(PROJECTS).put({ owner, meta, doc: update.doc } satisfies ProjectRecord, key(owner, meta.id));
  await finished(tx);
  return { meta, doc: update.doc, imageUri: URL.createObjectURL(blob) };
}

/** Saves the edit. Resolves false when the project no longer exists (deleted meanwhile), so nothing was saved. */
export async function saveProject(owner: string, id: string, update: ProjectUpdate): Promise<boolean> {
  const db = await openDb();
  const tx = db.transaction(PROJECTS, 'readwrite');
  const store = tx.objectStore(PROJECTS);
  const record = (await done(store.get(key(owner, id)))) as ProjectRecord | undefined;
  if (!record) return false;
  store.put(
    {
      ...record,
      doc: update.doc,
      meta: {
        ...record.meta,
        updatedAt: Date.now(),
        thumb: update.thumb === undefined ? record.meta.thumb : update.thumb,
        label: update.label ?? record.meta.label,
        exportedAt: update.exportedAt ?? record.meta.exportedAt,
      },
    } satisfies ProjectRecord,
    key(owner, id),
  );
  await finished(tx);
  return true;
}

export async function loadProject(owner: string, id: string): Promise<LoadedProject | null> {
  const db = await openDb();
  const tx = db.transaction([PROJECTS, IMAGES]);
  const [record, blob] = await Promise.all([
    done(tx.objectStore(PROJECTS).get(key(owner, id))) as Promise<ProjectRecord | undefined>,
    done(tx.objectStore(IMAGES).get(key(owner, id))) as Promise<Blob | undefined>,
  ]);
  if (!record || !blob) return null;
  return { meta: record.meta, doc: record.doc, imageUri: URL.createObjectURL(blob) };
}

export async function deleteProject(owner: string, id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([PROJECTS, IMAGES], 'readwrite');
  tx.objectStore(PROJECTS).delete(key(owner, id));
  tx.objectStore(IMAGES).delete(key(owner, id));
  await finished(tx);
}

/** Removes every project saved by this user in this browser (used when the account is deleted). */
export async function deleteAllProjects(owner: string): Promise<void> {
  const db = await openDb();
  const range = IDBKeyRange.bound(`${owner}/`, `${owner}/￿`);
  const tx = db.transaction([PROJECTS, IMAGES], 'readwrite');
  tx.objectStore(PROJECTS).delete(range);
  tx.objectStore(IMAGES).delete(range);
  await finished(tx);
}
