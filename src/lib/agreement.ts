import { SIGN_UP_VERSION, tickCounts } from '@/constants/agreements';
import { AccountError, callFunction } from '@/lib/account';
import { reportError } from '@/lib/monitoring';
import { readLocal, removeLocal, writeLocal } from '@/lib/storage';

/**
 * The sign-up agreement (18 or older, Terms), kept on the server in `agreements/{uid}`.
 *
 * The box is ticked before anyone is signed in, so the tick waits on this device until there is an account to save it
 * under. Someone who ticked the box is let in even when the server can't be reached; saving is tried again at every start,
 * and before a purchase, which the server refuses without it.
 */
const TICK_KEY = 'ezmorph.agreePending';
const keyFor = (uid: string) => `ezmorph.agreed.${uid}`;
const UNSENT = `${SIGN_UP_VERSION}:unsent`;
const ASK_WAIT_MS = 8_000;
const NOT_READY = 'EZMorph can’t save your agreement right now. Please try again later.';

/** The box on the sign-in screen was ticked or cleared. */
export function rememberTick(ticked: boolean): void {
  if (ticked) writeLocal(TICK_KEY, `${SIGN_UP_VERSION}@${Date.now()}`);
  else removeLocal(TICK_KEY);
}

async function send(uid: string): Promise<void> {
  await callFunction('signUpAgreement', { accept: SIGN_UP_VERSION }, NOT_READY);
  writeLocal(keyFor(uid), SIGN_UP_VERSION);
}

/** Saves this account's agreement: on the device at once, on the server as soon as it answers. */
export function agree(uid: string): void {
  removeLocal(TICK_KEY);
  writeLocal(keyFor(uid), UNSENT);
  send(uid).catch((err) => {
    // No connection, or a server without this function yet, is put right by a later try.
    if (!(err instanceof AccountError && err.code === 'unavailable')) reportError(err, 'auth', { step: 'agreement' });
  });
}

/** Whether this account has agreed to today's version. False also when nobody can say, so the person is asked. */
export async function hasAgreed(uid: string): Promise<boolean> {
  const known = readLocal(keyFor(uid));
  if (known === SIGN_UP_VERSION) return true;
  if (known === UNSENT || tickCounts(readLocal(TICK_KEY), Date.now())) {
    agree(uid);
    return true;
  }
  const late = new Promise<null>((resolve) => setTimeout(() => resolve(null), ASK_WAIT_MS));
  const answer = await Promise.race([callFunction<{ version: string | null }>('signUpAgreement', {}, NOT_READY).catch(() => null), late]);
  if (answer?.version !== SIGN_UP_VERSION) return false;
  writeLocal(keyFor(uid), SIGN_UP_VERSION);
  return true;
}

/** Before a purchase: makes sure the server has the agreement. Rejects with a message for the person when it can't. */
export async function ensureAgreementSaved(uid: string): Promise<void> {
  if (readLocal(keyFor(uid)) !== SIGN_UP_VERSION) await send(uid);
}
