import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
] as const;

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const databaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;

function initDb(): Firestore {
  const localCache = persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  });
  try {
    return databaseId
      ? initializeFirestore(app, { localCache }, databaseId)
      : initializeFirestore(app, { localCache });
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = initDb();
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  googleProvider.addScope(scope);
}

// In-memory access token cache ONLY (never stored in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function isAuthFlowActive(): boolean {
  return isSigningIn;
}

export function subscribeAuth(
  onUserChange: (user: User | null, accessToken: string | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
    }
    onUserChange(user, cachedAccessToken);
  });
}

function formatAuthError(err: unknown): Error {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';

  if (code === 'auth/unauthorized-domain') {
    return new Error(
      `Domain "${host}" belum diizinkan di Firebase Auth. Tambahkan "${host}" di Firebase Console > Authentication > Settings > Authorized domains.`
    );
  }
  if (code === 'auth/popup-blocked') {
    return new Error('Popup login Google diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.');
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error('Popup login Google ditutup sebelum selesai.');
  }
  return err instanceof Error ? err : new Error(String(err));
}

export async function signInWithGoogle(): Promise<{ user: User; accessToken: string | null }> {
  isSigningIn = true;
  try {
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken ?? null;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    throw formatAuthError(err);
  } finally {
    isSigningIn = false;
  }
}

export async function reauthorizeWorkspaceScopes(): Promise<{ user: User; accessToken: string | null }> {
  isSigningIn = true;
  try {
    googleProvider.setCustomParameters({ prompt: 'consent' });
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken ?? null;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    throw formatAuthError(err);
  } finally {
    isSigningIn = false;
  }
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function signOutUser(): Promise<void> {
  cachedAccessToken = null;
  await signOut(auth);
}

export async function deleteCurrentFirebaseUser(): Promise<void> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Tidak ada sesi akun aktif.');
  }
  try {
    await current.delete();
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(current, googleProvider);
      await current.delete();
    } else {
      throw formatAuthError(err);
    }
  } finally {
    cachedAccessToken = null;
    try {
      await clearIndexedDbPersistence(db);
    } catch {
      // IndexedDB clear may fail while active listeners exist; safe to ignore
    }
  }
}

// Structured Firestore Error Handling (without exposing user email/UID in UI errors)
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
  };
  if (import.meta.env.DEV) {
    console.error('Firestore Error:', errInfo.operationType, errInfo.path);
  }
  throw new Error(JSON.stringify(errInfo));
}
