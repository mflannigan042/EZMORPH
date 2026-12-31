/**
 * Rules that stop AI edits from running up the Google bill. No Firebase or network, so they can be tested directly.
 * The settings (`AI_TEST_USERS`, `AI_DAILY_LIMIT`, `APP_CHECK`) are read in ai.ts.
 */

/** The comma-separated `AI_TEST_USERS` setting as a list of Firebase user IDs. */
export const parseUsers = (raw: string): string[] => raw.split(',').map((s) => s.trim()).filter(Boolean);

/**
 * May this paid plan use AI? A plan bought with real money may. One bought in a store's test mode (anyone can use
 * Stripe's public test card) costs its owner nothing but costs us, so only the approved test accounts may.
 * An entitlement written before `live` was recorded counts as a test one.
 */
export function mayUseAi(live: unknown, uid: string, testUsers: readonly string[]): boolean {
  return live === true || testUsers.includes(uid);
}

/**
 * What to do with a request, given whether App Check proved it comes from the real app. `verified` is false when the
 * proof is missing or wrong. Only the exact setting "enforce" refuses anything, so a typo can't lock customers out. The
 * approved test accounts may always pass: a test build outside Google Play has no proof to send.
 */
export function appCheckVerdict(
  verified: boolean,
  uid: string,
  testUsers: readonly string[],
  setting: string,
): 'pass' | 'log' | 'refuse' {
  if (verified || testUsers.includes(uid)) return 'pass';
  return setting === 'enforce' ? 'refuse' : 'log';
}

/** The UTC day, which is when the daily total starts again. */
export const dayKey = (now: Date): string => now.toISOString().slice(0, 10);

const count = (used: unknown): number => (typeof used === 'number' && used > 0 ? used : 0);

/** Adds one edit to the day's total for everybody, or null when the total has reached `limit` (0 turns AI off). */
export function takeDaily(used: unknown, limit: number): number | null {
  const now = count(used);
  return now < limit ? now + 1 : null;
}

/**
 * True for the edit that brings the day's total to 70% of the limit, so the owner is told once, while there is still
 * time to raise it. An edit given back at that point can make it true a second time.
 */
export const reachesWarning = (total: number, limit: number): boolean => total === Math.ceil(limit * 0.7);

/** The day's total after giving one edit back. */
export const giveBackDaily = (used: unknown): number => Math.max(0, count(used) - 1);
