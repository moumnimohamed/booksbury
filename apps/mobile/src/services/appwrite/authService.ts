import { AppwriteException, ID, IdTokenProvider, type Models } from 'react-native-appwrite';

import { readJson, removeKeys, storageKey, writeJson } from '@/services/storage/keyValueStore';
import { useAuthStore, type SignedInUser } from '@/store/authStore';
import { accountErrorMessage } from '@/utils/accountForm';

import { appwriteAccount, isAppwriteConfigured } from './appwrite';

/**
 * Google OAuth client ids, read once. Google Sign-In on the phone needs the
 * "Web client" id (the one set in Appwrite > Auth > Google), and on iOS also
 * the iOS client id. They identify the app, they are not secrets. Set them in
 * `.env.local` (see `.env.example`).
 */
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';

/** Google sign-in shows only once its client id is in the build. Email and password always work. */
export const isGoogleSignInAvailable = GOOGLE_WEB_CLIENT_ID !== '';

/** The last signed-in user, so the app opens signed in when it starts offline. */
const USER_KEY = storageKey('signed-in-user');

export class SignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SignInError';
  }
}

type GoogleSignInModule = typeof import('@react-native-google-signin/google-signin');

let googleModule: Promise<GoogleSignInModule> | null = null;

/**
 * Loads Google Sign-In on first use, configured. It looks up its native module
 * as soon as it is imported, so a top-level import would crash every build made
 * before it was added, even while Google sign-in is switched off.
 */
const loadGoogle = (): Promise<GoogleSignInModule> => {
  googleModule ??= import('@react-native-google-signin/google-signin').then((google) => {
    google.GoogleSignin.configure({
      webClientId: GOOGLE_WEB_CLIENT_ID,
      ...(GOOGLE_IOS_CLIENT_ID !== '' && { iosClientId: GOOGLE_IOS_CLIENT_ID }),
    });
    return google;
  });
  return googleModule;
};

const toSignedInUser = (user: Models.User): SignedInUser => ({
  uid: user.$id,
  name: user.name || null,
  email: user.email || null,
  photoUrl: null,
});

const setUser = (user: SignedInUser | null): void => {
  useAuthStore.getState().setUser(user);
  void (user ? writeJson(USER_KEY, user) : removeKeys(USER_KEY));
};

/** `true` when Appwrite says the session is gone (signed out elsewhere, expired). */
const isSignedOutError = (error: unknown): boolean => error instanceof AppwriteException && error.code === 401;

/**
 * Reads who is signed in, at launch. Appwrite has no live session listener:
 * the session is a cookie kept by the phone's network layer,
 * and `account.get()` answers 401 when there is none. Offline, the last
 * known user is kept, so the app does not sign the learner out.
 */
export const restoreSession = async (): Promise<void> => {
  const saved = await readJson<SignedInUser>(USER_KEY);
  if (!isAppwriteConfigured) {
    setUser(null);
    return;
  }
  try {
    setUser(toSignedInUser(await appwriteAccount.get()));
  } catch (error) {
    setUser(isSignedOutError(error) ? null : saved);
  }
};

const assertConfigured = (): void => {
  if (!isAppwriteConfigured) {
    throw new SignInError('Accounts are not set up in this build yet (EXPO_PUBLIC_APPWRITE_ENDPOINT and EXPO_PUBLIC_APPWRITE_PROJECT_ID are missing).');
  }
};

const toSignInError = (error: unknown, fallback: string): SignInError => {
  if (error instanceof SignInError) return error;
  if (error instanceof AppwriteException) return new SignInError(accountErrorMessage(error.type, error.code, error.message || fallback));
  return new SignInError(error instanceof Error && error.message ? error.message : fallback);
};

/**
 * Opens a session with an email and password. A session left open on this
 * phone (another account) is closed first: Appwrite refuses a second one.
 */
export const logInWithEmail = async (email: string, password: string): Promise<void> => {
  assertConfigured();
  await appwriteAccount.deleteSession({ sessionId: 'current' }).catch(() => undefined);
  try {
    await appwriteAccount.createEmailPasswordSession({ email: email.trim(), password });
    setUser(toSignedInUser(await appwriteAccount.get()));
  } catch (error) {
    throw toSignInError(error, 'Log-in did not work. Try again.');
  }
};

/**
 * Changes the account's email. Appwrite asks for the current password, so a
 * phone left unlocked cannot hand the account to someone else.
 */
export const changeEmail = async (newEmail: string, password: string): Promise<void> => {
  assertConfigured();
  try {
    setUser(toSignedInUser(await appwriteAccount.updateEmail({ email: newEmail.trim(), password })));
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 401) throw new SignInError('Your password is wrong.');
    if (error instanceof AppwriteException && error.code === 409) throw new SignInError('Another account already uses this email.');
    throw toSignInError(error, 'The email was not changed. Try again.');
  }
};

/** Changes the account's password, after checking the current one. */
export const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
  assertConfigured();
  try {
    await appwriteAccount.updatePassword({ password: newPassword, oldPassword: currentPassword });
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 401) throw new SignInError('Your current password is wrong.');
    throw toSignInError(error, 'The password was not changed. Try again.');
  }
};

/** Creates an account with an email and password, then logs in to it. */
export const signUpWithEmail = async (name: string, email: string, password: string): Promise<void> => {
  assertConfigured();
  // Only a guest may create an account: an old session on this phone would make Appwrite refuse.
  await appwriteAccount.deleteSession({ sessionId: 'current' }).catch(() => undefined);
  try {
    await appwriteAccount.create({ userId: ID.unique(), email: email.trim(), password, ...(name.trim() !== '' && { name: name.trim() }) });
  } catch (error) {
    throw toSignInError(error, 'The account was not created. Try again.');
  }
  await logInWithEmail(email, password);
};

/**
 * Signs in with the Google account of the phone, then hands Google's ID token
 * to Appwrite, which checks it and opens a session (no browser involved).
 * Resolves `false` when the learner closed the Google screen.
 */
export const signInWithGoogle = async (): Promise<boolean> => {
  assertConfigured();
  if (!isGoogleSignInAvailable) {
    throw new SignInError('Google sign-in is not set up in this build yet (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is missing).');
  }
  const { GoogleSignin, isCancelledResponse, isErrorWithCode, statusCodes } = await loadGoogle();
  let idToken: string;
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) return false;
    if (!response.data.idToken) throw new SignInError('Google did not return an identity token. Check the web client id.');
    idToken = response.data.idToken;
  } catch (error) {
    if (error instanceof SignInError) throw error;
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return false;
      if (error.code === statusCodes.IN_PROGRESS) throw new SignInError('Sign-in is already open.');
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new SignInError('Google Play services are missing or out of date.');
    }
    throw new SignInError(error instanceof Error && error.message ? error.message : 'Sign-in did not work. Try again.');
  }
  try {
    await appwriteAccount.createIdTokenSession({ provider: IdTokenProvider.Google, idToken });
    setUser(toSignedInUser(await appwriteAccount.get()));
    return true;
  } catch (error) {
    // Google signed in but Appwrite refused: the next try should show the account picker again.
    await GoogleSignin.signOut().catch(() => null);
    throw toSignInError(error, 'Your account did not open. Try again.');
  }
};

export const signOut = async (): Promise<void> => {
  if (isGoogleSignInAvailable) {
    const { GoogleSignin } = await loadGoogle();
    await GoogleSignin.signOut().catch(() => null);
  }
  try {
    await appwriteAccount.deleteSession({ sessionId: 'current' });
  } catch (error) {
    // Already signed out on the server: the phone still forgets the account.
    if (!isSignedOutError(error)) throw error;
  }
  setUser(null);
};
