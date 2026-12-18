import { getShareExtensionKey } from 'expo-share-intent';

/**
 * A photo shared into the app arrives as a deep link carrying the share key.
 * It is not a screen, so send it to the start screen, which opens the editor.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (path.includes(`dataUrl=${getShareExtensionKey()}`)) return '/';
    return path;
  } catch {
    return '/';
  }
}
