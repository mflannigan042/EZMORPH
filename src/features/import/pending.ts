/**
 * A photo made on another screen (the collage) that the editor should open as a new project. The editor
 * takes it when it comes back into view. Held in memory only; nothing is stored.
 */
let pending: string | null = null;

export function setPendingPhoto(uri: string): void {
  pending = uri;
}

/** Returns the waiting photo once, then forgets it. */
export function takePendingPhoto(): string | null {
  const uri = pending;
  pending = null;
  return uri;
}
