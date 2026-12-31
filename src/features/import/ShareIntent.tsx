import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { useEffect, useRef, type ReactNode } from 'react';

import { nameFromFile } from '@/features/projects/name';

import { checkSize, isSupportedPhoto, UNSUPPORTED_MESSAGE } from './limits';

/** Android: lets other apps send a photo to EZMorph from their Share sheet. Goes above the screens. */
export function ShareIntentRoot({ children }: { children: ReactNode }) {
  return <ShareIntentProvider>{children}</ShareIntentProvider>;
}

/**
 * Opens a photo shared into the app. The share waits in the provider until the
 * editor is on screen, so a photo shared while signed out opens after sign-in.
 */
export function useSharedPhoto(
  onPhoto: (uri: string, warning: string | null, name?: string) => Promise<void>,
  onFail: (message: string) => void,
) {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const latest = useRef({ onPhoto, onFail });
  useEffect(() => {
    latest.current = { onPhoto, onFail };
  });

  useEffect(() => {
    if (!hasShareIntent) return;
    const file = shareIntent.files?.[0];
    resetShareIntent();
    if (!file) return;
    if (!isSupportedPhoto(file.fileName ?? file.path, file.mimeType ?? '')) {
      latest.current.onFail(UNSUPPORTED_MESSAGE);
      return;
    }
    const check = checkSize(file.width ?? 0, file.height ?? 0);
    if (check.level === 'reject') latest.current.onFail(check.message);
    else void latest.current.onPhoto(file.path, check.level === 'warn' ? check.message : null, nameFromFile(file.fileName));
  }, [hasShareIntent, shareIntent, resetShareIntent]);
}
