import { appCheckToken } from '@/lib/appCheck';
import { auth } from '@/lib/auth';
import { plainFields } from '@/lib/billing/serverEntitlement';

/**
 * Account actions that run in Cloud Functions. Calls use the Firebase
 * callable protocol over plain fetch, so the same code works on web, iOS
 * and Android without the Functions SDK.
 */
const FUNCTIONS_BASE =
  process.env.EXPO_PUBLIC_FIREBASE_EMULATORS === '1'
    ? 'http://127.0.0.1:5001/ezmorph-a56a4/us-central1'
    : 'https://us-central1-ezmorph-a56a4.cloudfunctions.net';

export class AccountError extends Error {
  constructor(
    message: string,
    readonly code: 'unavailable' | 'unauthenticated' | 'failed',
  ) {
    super(message);
    this.name = 'AccountError';
  }
}

/** Server errors whose message is written for the user (allowance used up, a request the AI can't do). */
const USER_MESSAGE_STATUSES = new Set(['RESOURCE_EXHAUSTED', 'FAILED_PRECONDITION', 'INVALID_ARGUMENT', 'PERMISSION_DENIED', 'UNAVAILABLE']);

/** Functions that cost us money on every call, so the server wants proof that the real app is asking (App Check). */
const APP_CHECKED = new Set(['aiEdit', 'upscaleImage']);

export async function callFunction<T>(
  name: string,
  data: unknown,
  notDeployed = 'Account deletion isn’t available yet. Please try again later or email support.',
): Promise<T> {
  const token = await auth.getIdToken();
  if (!token) throw new AccountError('Sign in again to continue.', 'unauthenticated');
  const proof = APP_CHECKED.has(name) ? await appCheckToken() : null;

  let response: Response;
  try {
    response = await fetch(`${FUNCTIONS_BASE}/${name}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
        ...(proof ? { 'X-Firebase-AppCheck': proof } : null),
      },
      body: JSON.stringify({ data }),
    });
  } catch {
    throw new AccountError('Can’t reach EZMorph right now. Check your connection and try again.', 'unavailable');
  }
  if (response.status === 404) {
    throw new AccountError(notDeployed, 'unavailable');
  }
  const body = (await response.json().catch(() => null)) as
    | { result?: T; error?: { status?: string; message?: string } }
    | null;
  if (body?.error) {
    if (body.error.status === 'UNAUTHENTICATED')
      throw new AccountError('Sign in again to continue.', 'unauthenticated');
    if (body.error.message && USER_MESSAGE_STATUSES.has(body.error.status ?? ''))
      throw new AccountError(body.error.message, 'failed');
    throw new AccountError('Something went wrong. Please try again or email support.', 'failed');
  }
  return body?.result as T;
}

const ENTITLEMENTS_URL = `${
  process.env.EXPO_PUBLIC_FIREBASE_EMULATORS === '1' ? 'http://127.0.0.1:8080' : 'https://firestore.googleapis.com'
}/v1/projects/ezmorph-a56a4/databases/(default)/documents/entitlements`;
const READ_TIMEOUT_MS = 8_000;

/**
 * This account's plan record from the server, or null when it has none. For the phone apps, which have no Firestore
 * SDK: the REST API with the person's own sign-in, under the same security rules (their own record only).
 */
export async function readPlanRecord(uid: string): Promise<Record<string, unknown> | null> {
  const token = await auth.getIdToken();
  if (!token) throw new AccountError('Sign in again to continue.', 'unauthenticated');
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), READ_TIMEOUT_MS);
  try {
    const response = await fetch(`${ENTITLEMENTS_URL}/${encodeURIComponent(uid)}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: stop.signal,
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new AccountError('Couldn’t check your plan. Please try again.', 'failed');
    return plainFields(await response.json());
  } catch (err) {
    if (err instanceof AccountError) throw err;
    throw new AccountError('Can’t reach EZMorph right now. Check your connection and try again.', 'unavailable');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Permanently deletes the signed-in user's account. Cancels any website
 * subscription and removes their records, then signs out on this device.
 */
export async function deleteAccount(): Promise<void> {
  await callFunction<{ deleted: boolean }>('deleteAccount', {});
  await auth.signOut().catch(() => {
    // The account no longer exists; any local sign-out error doesn't matter.
  });
}
