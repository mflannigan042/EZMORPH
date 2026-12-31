/** A purchase problem with a message already written for the user (phones). */
export class BillingError extends Error {
  code: 'not-configured' | 'not-available' | 'pending' | 'network' | 'unconfirmed';

  constructor(message: string, code: BillingError['code']) {
    super(message);
    this.name = 'BillingError';
    this.code = code;
  }
}

const MESSAGES: Record<string, string> = {
  'functions/unauthenticated': 'Please sign in again to continue.',
  'functions/failed-precondition': 'You already have a paid plan on this account. Open Settings to change or cancel it.',
  'functions/permission-denied': 'Checkout isn’t available from this web address.',
  'functions/unavailable': 'Can’t reach EZMorph right now. Check your connection and try again.',
  'functions/not-found': 'Checkout isn’t set up yet. Please try again later.',
};

/** Turns a Firebase Functions error into a short message for the paywall. */
export function billingErrorMessage(err: unknown): string {
  if (err instanceof BillingError) return err.message;
  const code = (err as { code?: string } | null)?.code ?? '';
  const message = (err as { message?: string } | null)?.message;
  if ((code === 'functions/failed-precondition' || code === 'functions/invalid-argument') && message) return message;
  // A server call made without the Firebase SDK, whose message is already written for the person.
  if ((err as { name?: string } | null)?.name === 'AccountError' && message) return message;
  // The browser reports an unreachable or undeployed function as a bare "internal" error.
  if (code === 'functions/internal' && (!message || /^internal( \[\d+\])?$/i.test(message)))
    return 'Checkout isn’t available yet. Please try again in a little while.';
  if (code === 'functions/internal' && message) return message;
  return MESSAGES[code] ?? 'Something went wrong starting checkout. Please try again.';
}
