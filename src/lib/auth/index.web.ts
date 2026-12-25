import {
  GoogleAuthProvider,
  RecaptchaVerifier,
  browserLocalPersistence,
  connectAuthEmulator,
  getAuth,
  getIdToken,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendPasswordResetEmail,
  sendSignInLinkToEmail,
  setPersistence,
  signInWithEmailLink,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';

import { USE_EMULATORS, firebaseApp } from '@/lib/firebase-web';
import { readLocal, removeLocal, writeLocal } from '@/lib/storage';

import type { AuthService, AuthUser, SignInMethod } from './types';

export * from './types';

const firebaseAuth = getAuth(firebaseApp);
if (USE_EMULATORS) connectAuthEmulator(firebaseAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {
  // Falls back to the SDK default (in-memory or session) when storage is blocked.
});

const EMAIL_KEY = 'ezmorph.emailForSignIn';

function methodOf(user: User): SignInMethod {
  const provider = user.providerData[0]?.providerId ?? '';
  if (provider === 'google.com') return 'google';
  if (provider === 'apple.com') return 'apple';
  if (provider === 'phone') return 'phone';
  return 'email';
}

function toAuthUser(user: User): AuthUser {
  return {
    id: user.uid,
    displayName: user.displayName,
    email: user.email,
    phone: user.phoneNumber,
    method: methodOf(user),
  };
}

let verifier: RecaptchaVerifier | null = null;

export const auth: AuthService = {
  isPreview: false,
  emailMode: 'link',
  // Apple needs a Services ID from an approved Apple Developer account.
  supports: { apple: false, google: true, email: true, phone: true },

  async getIdToken() {
    const user = firebaseAuth.currentUser;
    return user ? getIdToken(user) : null;
  },

  subscribe(listener) {
    return onAuthStateChanged(firebaseAuth, (user) => listener(user ? toAuthUser(user) : null));
  },

  async signInWithGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(firebaseAuth, provider);
  },

  async signInWithApple() {
    throw Object.assign(new Error('Apple sign-in is not set up yet'), { code: 'auth/operation-not-allowed' });
  },

  async signInWithEmailPassword() {
    throw Object.assign(new Error('The website signs in with email links'), { code: 'auth/operation-not-allowed' });
  },

  async sendPasswordReset(email) {
    await sendPasswordResetEmail(firebaseAuth, email);
  },

  async sendEmailLink(email) {
    await sendSignInLinkToEmail(firebaseAuth, email, {
      url: `${window.location.origin}/sign-in`,
      handleCodeInApp: true,
      android: { packageName: 'com.ezmorph.app', installApp: true },
      linkDomain: 'ezmorph.app',
    });
    writeLocal(EMAIL_KEY, email);
  },

  async completeEmailLink(url, email) {
    if (!isSignInWithEmailLink(firebaseAuth, url)) return 'not-a-link';
    const address = email ?? readLocal(EMAIL_KEY);
    if (!address) return 'need-email';
    await signInWithEmailLink(firebaseAuth, address, url);
    removeLocal(EMAIL_KEY);
    // Drop the one-time code from the address bar.
    window.history.replaceState(null, '', '/sign-in');
    return 'signed-in';
  },

  async startPhoneSignIn(phoneE164, recaptchaContainerId) {
    verifier?.clear();
    verifier = new RecaptchaVerifier(firebaseAuth, recaptchaContainerId, { size: 'invisible' });
    const confirmation = await signInWithPhoneNumber(firebaseAuth, phoneE164, verifier);
    return {
      confirm: async (code) => {
        await confirmation.confirm(code);
      },
    };
  },

  async signOut() {
    await firebaseSignOut(firebaseAuth);
  },
};
