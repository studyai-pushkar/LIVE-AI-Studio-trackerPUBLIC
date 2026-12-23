import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
] as const;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
WORKSPACE_SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
// Keep OAuth access token strictly in memory (never in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export function getAuthErrorMessage(err: unknown): {
  message: string;
  isCancellation: boolean;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return {
        message: 'Sign-in window was closed before completing. Click "Sign in with Google" to try again.',
        isCancellation: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        message: 'A sign-in window is already open. Please finish signing in there.',
        isCancellation: true,
      };
    case 'auth/popup-blocked':
      return {
        message: 'Your browser blocked the sign-in pop-up. Please allow pop-ups for this site and try again.',
        isCancellation: false,
      };
    case 'auth/unauthorized-domain':
      return {
        message: 'This domain is not yet authorized for Google Sign-In in the project settings.',
        isCancellation: false,
      };
    case 'auth/network-request-failed':
      return {
        message: 'Network error during sign-in. Please check your connection and try again.',
        isCancellation: false,
      };
    default:
      return {
        message: 'Unable to complete Google Sign-In. Please allow pop-ups and try again.',
        isCancellation: false,
      };
  }
}

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  if (isSigningIn) return null;
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google access permissions.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = (): void => {
  cachedAccessToken = null;
};

export const logout = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};
