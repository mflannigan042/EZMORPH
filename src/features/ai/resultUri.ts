import { File, Paths } from 'expo-file-system';

/** iOS and Android: the AI's picture as a file the project store can copy. */
export async function aiResultUri(base64: string, mimeType: string): Promise<string> {
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const file = new File(Paths.cache, `ezmorph-ai-${Date.now()}.${ext}`);
  file.create();
  await file.write(base64, { encoding: 'base64' });
  return file.uri;
}
