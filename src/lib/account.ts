import { auth } from '@/lib/auth';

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
  }
}

/** Server errors whose message is written for the user (allowance used up, a request the AI can't do). */
const USER_MESSAGE_STATUSES = new Set(['RESOURCE_EXHAUSTED', 'FAILED_PRECONDITION', 'INVALID_ARGUMENT', 'PERMISSION_DENIED', 'UNAVAILABLE']);

export async function callFunction<T>(
  name: string,
  data: unknown,
  notDeployed = 'Account deletion isn’t available yet. Please try again later or email support.',
): Promise<T> {
  const token = await auth.getIdToken();
  if (!token) throw new AccountError('Sign in again to continue.', 'unauthenticated');

  let response: Response;
  try {
    response = await fetch(`${FUNCTIONS_BASE}/${name}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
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
