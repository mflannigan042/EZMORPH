type PendingPhoto = { uri: string; name: string };

/**
 * A photo made on another screen (the collage) that the editor should open as a new project. The editor
 * takes it when it comes back into view. Held in memory only; nothing is stored.
 */
let pending: PendingPhoto | null = null;

export function setPendingPhoto(photo: PendingPhoto): void {
  pending = photo;
}

/** Returns the waiting photo once, then forgets it. */
export function takePendingPhoto(): PendingPhoto | null {
  const photo = pending;
  pending = null;
  return photo;
}
