import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let cachedAuth: Auth | null = null;

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured) return null;
  if (cachedAuth) return cachedAuth;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export async function signInWithFirebaseEmail(email: string, password: string): Promise<string | null> {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return await cred.user.getIdToken();
  } catch (signInError: any) {
    if (signInError?.code === 'auth/wrong-password') throw new Error('Wrong password for this email');
    // Newer Firebase projects report "unknown user" and "wrong password" with the same code
    if (!['auth/invalid-credential', 'auth/user-not-found'].includes(signInError?.code)) throw signInError;
    try {
      const created = await createUserWithEmailAndPassword(auth, email, password);
      return await created.user.getIdToken();
    } catch (createError: any) {
      throw createError?.code === 'auth/email-already-in-use' ? new Error('Wrong password for this email') : createError;
    }
  }
}
