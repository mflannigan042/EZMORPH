import type { AuthService, AuthUser, SignInMethod } from './types';

export * from './types';

/**
 * iOS and Android sign-in in PREVIEW MODE: no real account is created.
 * Replaced by @react-native-firebase/auth once the corrected
 * GoogleService-Info.plist and google-services.json (lowercase
 * com.ezmorph.app) are added to the project.
 */
let current: AuthUser | null = null;
const listeners = new Set<(user: AuthUser | null) => void>();

function setUser(user: AuthUser | null) {
  current = user;
  listeners.forEach((l) => l(user));
}

function preview(method: SignInMethod, extra: Partial<AuthUser> = {}) {
  setUser({ id: `preview-${method}`, displayName: 'Preview user', email: null, phone: null, method, ...extra });
}

export const auth: AuthService = {
  isPreview: true,
  supports: { apple: true, google: true, email: true, phone: true },
  subscribe(listener) {
    listeners.add(listener);
    listener(current);
    return () => listeners.delete(listener);
  },
  async signInWithGoogle() {
    preview('google');
  },
  async signInWithApple() {
    preview('apple');
  },
  async sendEmailLink(email) {
    preview('email', { email });
  },
  async completeEmailLink() {
    return 'not-a-link';
  },
  async startPhoneSignIn(phone) {
    return { confirm: async () => preview('phone', { phone }) };
  },
  async signOut() {
    setUser(null);
  },
};
