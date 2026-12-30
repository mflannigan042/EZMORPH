import { deleteApp, initializeApp } from 'firebase/app';
import type { AppCheck } from 'firebase/app-check';

import { firebaseApp, USE_EMULATORS } from '@/lib/firebase-web';

/**
 * The website's reCAPTCHA Enterprise key (score-based, so nobody ever solves a puzzle). It is public by design, like
 * the Firebase settings in firebase-web.ts, and only works on our own domains. Kept here and not in a build setting, so a
 * build can't quietly go out without it. Empty means App Check is off. Setup: docs/app-check.md.
 */
const SITE_KEY: string = '6LfVi1QuAAAAAENml93eVJGCvSheSjKA-TEmBmDy';

/** Google asks sites that hide the reCAPTCHA badge to say they use it; the AI tab does when this is true. */
export const USES_RECAPTCHA = SITE_KEY !== '' && !USE_EMULATORS;

/** A blocked or slow reCAPTCHA must not hold an AI edit up for longer than this. */
const TIMEOUT_MS = 10_000;

let starting: Promise<AppCheck> | null = null;

/**
 * App Check gets a Firebase app of its own. On the shared one, sign-in and Firestore would wait for reCAPTCHA too, and
 * a browser that blocks it could lose more than the AI tools. The SDK and Google's script load at the first AI edit.
 */
async function start(): Promise<AppCheck> {
  const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
  const app = initializeApp(firebaseApp.options, 'app-check');
  try {
    return initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(SITE_KEY),
      isTokenAutoRefreshEnabled: false,
    });
  } catch (err) {
    void deleteApp(app);
    throw err;
  }
}

/**
 * Proof for our server that a request comes from the real website, or null when there is none (App Check is off,
 * or the browser blocks reCAPTCHA). The server decides what to do without it.
 */
export async function appCheckToken(): Promise<string | null> {
  if (!USES_RECAPTCHA) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), TIMEOUT_MS);
  });
  const token = (async () => {
    const { getToken } = await import('firebase/app-check');
    // A failed start (a dropped connection while the SDK loads) is tried again at the next edit.
    starting ??= start().catch((err) => {
      starting = null;
      throw err;
    });
    return (await getToken(await starting)).token;
  })().catch(() => null);
  try {
    return await Promise.race([token, tooSlow]);
  } finally {
    clearTimeout(timer);
  }
}
