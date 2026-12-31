/**
 * Versions of the two boxes people tick: at sign-up (18 or older, Terms) and above the buy button (automatic renewal).
 * The server saves the version with each yes, and git keeps the words that belonged to it. So when the words change,
 * change the version here and add the new one to `functions/src/saleRules.ts`; a new sign-up version asks everybody again.
 * The words are pinned by tests (`agreements.test.ts`, `copy.test.ts`).
 */
export const SIGN_UP_VERSION = '2026-12-31';
export const PLAN_CONSENT_VERSION = '2026-12-31';

/** The sign-up box, in pieces so the two names can be links. */
export const SIGN_UP_WORDS = {
  before: 'I am 18 or older, and I agree to the ',
  terms: 'Terms of Service',
  between: '. I have read the ',
  privacy: 'Privacy Policy',
  after: '.',
} as const;

export const signUpText = Object.values(SIGN_UP_WORDS).join('');

/** How long a tick on the sign-in screen waits for the sign-in to finish (an emailed link can take a while). */
export const TICK_LASTS_MS = 24 * 60 * 60 * 1000;

/** Whether a saved tick (`version@time`) still counts: this version, and not too long ago. */
export function tickCounts(saved: string | null, now: number): boolean {
  const [version, at] = (saved ?? '').split('@');
  const age = now - Number(at || NaN);
  return version === SIGN_UP_VERSION && age >= 0 && age <= TICK_LASTS_MS;
}
