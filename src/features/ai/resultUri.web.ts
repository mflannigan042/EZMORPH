/** Web: a data address the project store can fetch. */
export async function aiResultUri(base64: string, mimeType: string): Promise<string> {
  return `data:${mimeType};base64,${base64}`;
}
