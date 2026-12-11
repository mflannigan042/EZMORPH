import { initializeApp } from 'firebase/app';

/**
 * Firebase web app for the EZMorph project, shared by sign-in, Firestore and
 * Cloud Functions on web. Only imported from `.web.ts` files, so it never
 * ends up in the iOS or Android bundle (those use React Native Firebase).
 *
 * These values identify the app to Firebase; they are not secrets. Access is
 * protected by Firebase security rules and the authorized-domains list.
 */
const firebaseConfig = {
  apiKey: 'AIzaSyCtPCn9fHF3Hz-qHfkjmpPJ2ziEtInH-p8',
  authDomain: 'ezmorph-a56a4.firebaseapp.com',
  projectId: 'ezmorph-a56a4',
  storageBucket: 'ezmorph-a56a4.firebasestorage.app',
  messagingSenderId: '668785497274',
  appId: '1:668785497274:web:2ddec08c733f295f3f1e83',
};

export const firebaseApp = initializeApp(firebaseConfig);

/** Region the Cloud Functions are deployed to (see functions/src/config.ts). */
export const FUNCTIONS_REGION = 'us-central1';

/**
 * Set EXPO_PUBLIC_FIREBASE_EMULATORS=1 to use the local Firebase emulators
 * (`npx firebase-tools emulators:start`) instead of the live project.
 */
export const USE_EMULATORS = process.env.EXPO_PUBLIC_FIREBASE_EMULATORS === '1';
