/**
 * App Check on phones: not built yet. Android's proof (Play Integrity) needs the app in Google Play Console, so it is
 * part of the Play Store step; until then only accounts in `AI_TEST_USERS` can use AI from the Android app once the
 * server enforces App Check. See docs/app-check.md.
 */
export const USES_RECAPTCHA: boolean = false;

export async function appCheckToken(): Promise<string | null> {
  return null;
}
