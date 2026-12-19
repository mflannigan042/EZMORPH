/** Web: the size in bytes of the photo's file, or null when it can't be read. */
export async function fileBytes(uri: string | number | null): Promise<number | null> {
  if (typeof uri !== 'string') return null;
  try {
    return (await (await fetch(uri)).blob()).size;
  } catch {
    return null;
  }
}
