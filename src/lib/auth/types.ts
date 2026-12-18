export type SignInMethod = 'apple' | 'google' | 'email' | 'phone';

export type AuthUser = {
  id: string;
  displayName: string | null;
  email: string | null;
  phone: string | null;
  method: SignInMethod;
};

export type PhoneConfirmation = {
  /** Finish phone sign-in with the 6-digit code from the text message. */
  confirm: (code: string) => Promise<void>;
};

export type EmailLinkResult = 'signed-in' | 'need-email' | 'not-a-link';

/**
 * One sign-in service per platform: `index.web.ts` uses the Firebase JS SDK,
 * `index.ts` (iOS and Android) uses React Native Firebase.
 */
export interface AuthService {
  /** True while sign-in is simulated and no real account is created. */
  isPreview: boolean;
  /** Which sign-in methods this platform can offer right now. */
  supports: Record<SignInMethod, boolean>;
  /** Web signs in with an emailed link; the phone apps use email and password. */
  emailMode: 'link' | 'password';
  subscribe(listener: (user: AuthUser | null) => void): () => void;
  signInWithGoogle(): Promise<void>;
  signInWithApple(): Promise<void>;
  /** Sign in with email and password, creating the account if it's new. */
  signInWithEmailPassword(email: string, password: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  /** Email a one-tap sign-in link to `email`. */
  sendEmailLink(email: string): Promise<void>;
  /** Finish sign-in when the app was opened from an email link. */
  completeEmailLink(url: string, email?: string): Promise<EmailLinkResult>;
  /** Text a code to a phone number in E.164 form (+15551234567). */
  startPhoneSignIn(phoneE164: string, recaptchaContainerId: string): Promise<PhoneConfirmation>;
  /** Firebase ID token of the signed-in user, for calling EZMorph's Cloud Functions. */
  getIdToken(): Promise<string | null>;
  signOut(): Promise<void>;
}

/** Turns a US phone number typed any way into E.164, or null if it isn't one. */
export function toUsE164(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  return null;
}

/** The message for an error we have no specific text for. Seeing it means something unexpected happened. */
export const AUTH_FALLBACK_MESSAGE = 'Something went wrong signing in. Please try again.';

/** Plain-language message for an auth error, or null when nothing should be shown. */
export function authErrorMessage(error: unknown): string | null {
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
    case 'auth/invalid-email':
      return 'That email address doesn’t look right. Check it and try again.';
    case 'auth/invalid-phone-number':
      return 'Enter a 10-digit US phone number.';
    case 'auth/invalid-verification-code':
      return 'That code doesn’t match. Check the text message and try again.';
    case 'auth/code-expired':
      return 'That code has expired. Send a new one.';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'This sign-in link has expired or was already used. Request a new one.';
    case 'auth/wrong-password':
      return 'That password doesn\u2019t match this email. Try again or reset your password.';
    case 'auth/weak-password':
      return 'Use a password with at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes and try again.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method isn’t turned on in Firebase yet.';
    case 'auth/billing-not-enabled':
      return 'Phone sign-in needs the Firebase Blaze plan, which isn’t turned on yet.';
    case 'auth/unauthorized-domain':
      return 'This website address isn’t on Firebase’s list of allowed domains yet.';
    case 'auth/network-request-failed':
      return 'Couldn’t reach the server. Check your connection and try again.';
    default:
      return AUTH_FALLBACK_MESSAGE;
  }
}
