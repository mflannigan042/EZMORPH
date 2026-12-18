/** A saved edit, listed on the Projects screen. */
export type ProjectMeta = {
  id: string;
  createdAt: number;
  updatedAt: number;
  /** Small JPG preview as a data URI, or null before the first save. */
  thumb: string | null;
  /** Short description, such as "IG Portrait · 3 slides". */
  label: string;
  /** When the photo was last exported (ms), or missing if it never was. Drives the Recent exports row. */
  exportedAt?: number;
};

export type LoadedProject = {
  meta: ProjectMeta;
  /** The editor's saved settings. Shape is owned by the editor, which merges it over its defaults. */
  doc: unknown;
  /** A URI the editor can load the original photo from. */
  imageUri: string;
};

export type ProjectUpdate = { doc: unknown; thumb?: string | null; label?: string; exportedAt?: number };

export function newProjectId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
