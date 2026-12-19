import { File } from 'expo-file-system';

/** iOS and Android: the size in bytes of the photo's file, or null when it can't be read. */
export async function fileBytes(uri: string | number | null): Promise<number | null> {
  if (typeof uri !== 'string') return null;
  try {
    const size = new File(uri).size;
    return Number.isFinite(size) ? size : null;
  } catch {
    return null;
  }
}
