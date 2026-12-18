import { File, Paths } from 'expo-file-system';

/**
 * Small key-value helpers for per-device conveniences (onboarding seen, default
 * export format). iOS and Android keep them in one JSON file in the app's
 * documents folder, so they survive a restart; web uses localStorage (see
 * `storage.web.ts`). Never store anything important here: it can be cleared at
 * any time (clearing app data, "Delete local data").
 */
const memory = new Map<string, string>();
let loaded = false;

const file = () => new File(Paths.document, 'ezmorph-local.json');

/** Reads the file once, the first time anything is read or written. */
function load(): void {
  if (loaded) return;
  loaded = true;
  try {
    const f = file();
    if (!f.exists) return;
    const data = JSON.parse(f.textSync()) as Record<string, unknown>;
    for (const [k, v] of Object.entries(data)) if (typeof v === 'string') memory.set(k, v);
  } catch {
    // Missing or damaged file: start empty.
  }
}

function persist(): void {
  try {
    const f = file();
    if (!f.exists) f.create();
    f.writeSync(JSON.stringify(Object.fromEntries(memory)));
  } catch {
    // Disk full or blocked; the in-memory copy still works for this session.
  }
}

export function readLocal(key: string): string | null {
  load();
  return memory.get(key) ?? null;
}

export function writeLocal(key: string, value: string): void {
  load();
  memory.set(key, value);
  persist();
}

export function removeLocal(key: string): void {
  load();
  if (memory.delete(key)) persist();
}
