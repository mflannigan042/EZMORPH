import {
  GoogleAuthProvider,
  OAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  getIdToken,
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithEmailLink,
  signInWithPhoneNumber,
  signOut as firebaseSignOut,
  type User,
} from '@react-native-firebase/auth';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import type { AuthService, AuthUser, SignInMethod } from './types';

export * from './types';

/**
 * iOS and Android sign-in through React Native Firebase (project ezmorph-a56a4).
 * Config comes from GoogleService-Info.plist and google-services.json.
 * Needs a development build: Expo Go can't load these native modules.
 */

// The "Web client" OAuth ID from google-services.json (client_type 3). Google
// issues the ID token for this client so Firebase can verify it.
const GOOGLE_WEB_CLIENT_ID = '668785497274-n13montillpbd18mblsfnft1tp9085iq.apps.googleusercontent.com';

GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });

const firebaseAuth = getAuth();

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

const cancelled = () => Object.assign(new Error('cancelled'), { code: 'auth/popup-closed-by-user' });

export const auth: AuthService = {
  isPreview: false,
  emailMode: 'password',
  // Sign in with Apple is offered on iPhone (Apple requires it there).
  supports: { apple: Platform.OS === 'ios', google: true, email: true, phone: true },

  async getIdToken() {
    const user = firebaseAuth.currentUser;
    return user ? getIdToken(user) : null;
  },

  subscribe(listener) {
    return onAuthStateChanged(firebaseAuth, (user) => listener(user ? toAuthUser(user) : null));
  },

  async signInWithGoogle() {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) throw cancelled();
    const idToken = response.data.idToken;
    if (!idToken) throw new Error('Google did not return an ID token');
    await signInWithCredential(firebaseAuth, GoogleAuthProvider.credential(idToken));
  },

  async signInWithApple() {
    // Firebase checks that Apple signed a hash of this one-time value.
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
    let result: AppleAuthentication.AppleAuthenticationCredential;
    try {
      result = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });
    } catch (e) {
      if (typeof e === 'object' && e && 'code' in e && (e as { code: string }).code === 'ERR_REQUEST_CANCELED') {
        throw cancelled();
      }
      throw e;
    }
    if (!result.identityToken) throw new Error('Apple did not return an identity token');
    const credential = new OAuthProvider('apple.com').credential({ idToken: result.identityToken, rawNonce });
    await signInWithCredential(firebaseAuth, credential);
  },

  async signInWithEmailPassword(email, password) {
    try {
      await signInWithEmailAndPassword(firebaseAuth, email, password);
    } catch (e) {
      const code = typeof e === 'object' && e && 'code' in e ? (e as { code: string }).code : '';
      // No account yet: create one with this email and password.
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        try {
          await createUserWithEmailAndPassword(firebaseAuth, email, password);
          return;
        } catch (createError) {
          const c = typeof createError === 'object' && createError && 'code' in createError
            ? (createError as { code: string }).code
            : '';
          // The account exists, so the password was wrong.
          if (c === 'auth/email-already-in-use') throw Object.assign(new Error('wrong password'), { code: 'auth/wrong-password' });
          throw createError;
        }
      }
      throw e;
    }
  },

  async sendPasswordReset(email) {
    await sendPasswordResetEmail(firebaseAuth, email);
  },

  async sendEmailLink() {
    throw Object.assign(new Error('Email links are sent from the website'), { code: 'auth/operation-not-allowed' });
  },

  async completeEmailLink(url, email) {
    if (!isSignInWithEmailLink(firebaseAuth, url)) return 'not-a-link';
    if (!email) return 'need-email';
    await signInWithEmailLink(firebaseAuth, email, url);
    return 'signed-in';
  },

  async startPhoneSignIn(phoneE164) {
    const confirmation = await signInWithPhoneNumber(firebaseAuth, phoneE164);
    return {
      confirm: async (code) => {
        await confirmation.confirm(code);
      },
    };
  },

  async signOut() {
    try {
      await GoogleSignin.signOut();
    } catch {
      // Not signed in with Google; nothing to clear.
    }
    await firebaseSignOut(firebaseAuth);
  },
};
