import type { PickedPhoto } from '../import/pickPhotos';

/** Dropping photos onto the page is a web feature; phones add photos with the picker. */
export function useDropPhotos(
  _onDrop: (photos: PickedPhoto[], notOpened: number) => void,
  _room: () => number,
): boolean {
  return false;
}
