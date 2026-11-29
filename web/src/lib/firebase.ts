/**
 * Lightweight Firebase Google Sign-In client for Dogmaticon.
 *
 * Loads official Firebase v11 ESM modules from Google's CDN on demand so the
 * Cloudflare/Vite bundle stays tiny and requires zero extra npm dependencies.
 * Configure via Vite env vars (can reuse your MythOS Firebase Web App config):
 *   VITE_FIREBASE_API_KEY
 *   VITE_FIREBASE_AUTH_DOMAIN
 *   VITE_FIREBASE_PROJECT_ID
 *   VITE_FIREBASE_APP_ID
 */

export interface AuthUser {
  uid: string;
  email: string | null;
  name: string | null;
  picture: string | null;
}

const FIREBASE_APP_CDN = 'https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js';
const FIREBASE_AUTH_CDN = 'https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js';

function getFirebaseConfig() {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env || {};
  const apiKey = String(env.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = String(env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const projectId = String(env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const appId = String(env.VITE_FIREBASE_APP_ID || '').trim();
  if (!apiKey || !projectId) return null;
  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    ...(appId ? { appId } : {}),
  };
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(getFirebaseConfig());
}

interface FirebaseRuntime {
  auth: unknown;
  authMod: {
    GoogleAuthProvider: new () => unknown;
    signInWithPopup: (auth: unknown, provider: unknown) => Promise<{ user: FirebaseRawUser }>;
    signOut: (auth: unknown) => Promise<void>;
    onAuthStateChanged: (auth: unknown, cb: (user: FirebaseRawUser | null) => void) => () => void;
  };
}

interface FirebaseRawUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  getIdToken: (forceRefresh?: boolean) => Promise<string>;
}

let runtimePromise: Promise<FirebaseRuntime | null> | null = null;
let currentRawUser: FirebaseRawUser | null = null;

async function loadFirebaseRuntime(): Promise<FirebaseRuntime | null> {
  const config = getFirebaseConfig();
  if (!config) return null;
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const [appMod, authMod] = await Promise.all([
        import(/* @vite-ignore */ FIREBASE_APP_CDN),
        import(/* @vite-ignore */ FIREBASE_AUTH_CDN),
      ]);
      const existing = typeof appMod.getApps === 'function' ? appMod.getApps() : [];
      const app = existing.length ? existing[0] : appMod.initializeApp(config);
      const auth = authMod.getAuth(app);
      return { auth, authMod };
    })().catch(() => {
      runtimePromise = null;
      return null;
    });
  }
  return runtimePromise;
}

function toAuthUser(raw: FirebaseRawUser | null): AuthUser | null {
  if (!raw) return null;
  return {
    uid: raw.uid,
    email: raw.email || null,
    name: raw.displayName || null,
    picture: raw.photoURL || null,
  };
}

export async function subscribeFirebaseAuth(cb: (user: AuthUser | null) => void): Promise<() => void> {
  const rt = await loadFirebaseRuntime();
  if (!rt) {
    cb(null);
    return () => {};
  }
  return rt.authMod.onAuthStateChanged(rt.auth, (raw) => {
    currentRawUser = raw;
    cb(toAuthUser(raw));
  });
}

export async function signInWithGoogle(): Promise<AuthUser> {
  const rt = await loadFirebaseRuntime();
  if (!rt) {
    throw new Error('Firebase login is not configured in this environment yet.');
  }
  const provider = new rt.authMod.GoogleAuthProvider();
  const cred = await rt.authMod.signInWithPopup(rt.auth, provider);
  currentRawUser = cred.user;
  return toAuthUser(cred.user)!;
}

export async function signOutFirebase(): Promise<void> {
  const rt = await loadFirebaseRuntime();
  if (!rt) return;
  await rt.authMod.signOut(rt.auth);
  currentRawUser = null;
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!currentRawUser) return null;
  try {
    return await currentRawUser.getIdToken();
  } catch {
    return null;
  }
}
