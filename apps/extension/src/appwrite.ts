/**
 * Appwrite for the background service worker: log-in (email and password, or
 * Google once it is set up) and the flashcards
 * table, over the REST API with fetch. Only the background imports this file, so
 * the popup and the content script stay small and talk to it by messages.
 *
 * No Appwrite SDK: the web SDK keeps its session fallback in window.localStorage,
 * and an MV3 service worker has no window. The calls below mirror what the SDK
 * sends (react-native-appwrite 3.5.2, Client.call, Query, TablesDB.listRows).
 */
import { APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, GOOGLE_WEB_CLIENT_ID, isGoogleConfigured, missingConfig } from './config';
import type { RecentCard, UserSummary } from './messages';
import { DATABASE_ID, FLASHCARDS_TABLE_ID, MAX_TITLE, MAX_URL, type RemoteFlashcard } from '@booksbury/shared';

const SESSION_KEY = 'appwriteSession';
const FALLBACK_COOKIES_HEADER = 'X-Fallback-Cookies';
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const ROW_ID_RANDOM_LENGTH = 6;

export const RECENT_CARDS_COUNT = 5;

/**
 * Appwrite sets the session as a cookie on its own domain, which a request from an
 * extension cannot count on. It then also returns the session in the
 * X-Fallback-Cookies response header (a JSON string). Like the official SDKs, this
 * client keeps that string and sends it back as the X-Fallback-Cookies request
 * header. It lives in chrome.storage.local, which survives the worker being stopped.
 */
type StoredSession = { fallbackCookies: string | null; user: UserSummary };

type AccountResponse = { $id: string; name: string; email: string };
type RowResponse = { $id: string } & Partial<RemoteFlashcard>;
type RowListResponse = { total: number; rows: RowResponse[] };
type ErrorBody = { message?: string; code?: number; type?: string };

export class SignedOutError extends Error {
  constructor() {
    super('Not signed in');
    this.name = 'SignedOutError';
  }
}

/** fetch itself failed: offline, DNS, or a host the manifest does not allow. */
export class OfflineError extends Error {
  constructor() {
    super('Network request failed');
    this.name = 'OfflineError';
  }
}

export class MissingConfigError extends Error {
  readonly names: string[];
  constructor(names: string[]) {
    super(`Missing build settings: ${names.join(', ')}`);
    this.name = 'MissingConfigError';
    this.names = names;
  }
}

/** An error answer from Appwrite: `{ message, code, type }`. */
export class AppwriteError extends Error {
  readonly code: number;
  readonly type: string;
  constructor(message: string, code: number, type: string) {
    super(message);
    this.name = 'AppwriteError';
    this.code = code;
    this.type = type;
  }
}

/** Google's answer in the redirect URL (`#error=access_denied`...). */
export class GoogleSignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleSignInError';
  }
}

type RequestOptions = {
  body?: unknown;
  /** Query strings built like the SDK's Query helpers. */
  queries?: string[];
  fallbackCookies?: string | null;
};

type Reply<T> = { data: T; fallbackCookies: string | null };

const request = async <T,>(method: 'GET' | 'POST' | 'DELETE', path: string, options: RequestOptions = {}): Promise<Reply<T>> => {
  const missing = missingConfig();
  if (missing.length > 0) throw new MissingConfigError(missing);
  const url = new URL(`${APPWRITE_ENDPOINT}${path}`);
  // The SDK flattens an array param as `queries[0]=...&queries[1]=...` (Service.flatten).
  options.queries?.forEach((query, index) => url.searchParams.append(`queries[${index}]`, query));

  const headers: Record<string, string> = { 'X-Appwrite-Project': APPWRITE_PROJECT_ID, 'Content-Type': 'application/json' };
  if (options.fallbackCookies) headers[FALLBACK_COOKIES_HEADER] = options.fallbackCookies;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'include',
      // Like the SDK, every non-GET call carries a JSON body, `{}` when it has no params.
      body: method === 'GET' ? undefined : JSON.stringify(options.body ?? {}),
    });
  } catch {
    throw new OfflineError();
  }

  const isJson = response.headers.get('content-type')?.includes('application/json') ?? false;
  const data: unknown = response.status === 204 ? null : isJson ? await response.json() : { message: await response.text() };
  if (!response.ok) {
    const error = (data ?? {}) as ErrorBody;
    throw new AppwriteError(error.message || `Appwrite answered ${response.status}`, error.code ?? response.status, error.type ?? '');
  }
  return { data: data as T, fallbackCookies: response.headers.get(FALLBACK_COOKIES_HEADER) };
};

const readSession = async (): Promise<StoredSession | null> => {
  const stored = await chrome.storage.local.get(SESSION_KEY);
  return (stored[SESSION_KEY] as StoredSession | undefined) ?? null;
};

const writeSession = (session: StoredSession): Promise<void> => chrome.storage.local.set({ [SESSION_KEY]: session });

const clearSession = (): Promise<void> => chrome.storage.local.remove(SESSION_KEY);

const randomBase36 = (length: number): string => Array.from(crypto.getRandomValues(new Uint8Array(length)), (byte) => (byte % 36).toString(36)).join('');

const randomHex = (byteCount: number): string => Array.from(crypto.getRandomValues(new Uint8Array(byteCount)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/** Up to 36 chars of [a-zA-Z0-9._-], starting with a letter. The app uses `card_...`. */
const newRowId = (): string => `web_${Date.now().toString(36)}_${randomBase36(ROW_ID_RANDOM_LENGTH)}`;

type IdTokenClaims = { nonce?: string; name?: string; picture?: string; email?: string };

/** Reads the JWT payload. The signature is Appwrite's to check, this is only for the nonce and the photo. */
const readIdTokenClaims = (idToken: string): IdTokenClaims => {
  try {
    const payload = idToken.split('.')[1] ?? '';
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as IdTokenClaims;
  } catch {
    return {};
  }
};

const summarizeAccount = (account: AccountResponse, photoUrl: string | null, fallbackName?: string): UserSummary => ({
  uid: account.$id,
  name: account.name || fallbackName || account.email.split('@')[0] || 'Friend',
  email: account.email,
  photoUrl,
});

/**
 * Runs a call as the signed-in user. A 401 can mean an expired session or a table
 * that refuses the user, so the account is checked before signing out locally.
 */
const asUser = async <T,>(run: (session: StoredSession) => Promise<T>): Promise<T> => {
  const session = await readSession();
  if (!session) throw new SignedOutError();
  try {
    return await run(session);
  } catch (error) {
    if (!(error instanceof AppwriteError) || error.code !== 401) throw error;
    const isSessionAlive = await request<AccountResponse>('GET', '/account', { fallbackCookies: session.fallbackCookies }).then(
      () => true,
      (accountError: unknown) => !(accountError instanceof AppwriteError && accountError.code === 401),
    );
    if (isSessionAlive) throw error;
    await clearSession();
    throw new SignedOutError();
  }
};

/** The signed-in user. Offline, the last known profile is kept so the popup still opens signed in. */
export const currentUser = async (): Promise<UserSummary | null> => {
  const session = await readSession();
  if (!session) return null;
  try {
    const { data: account } = await request<AccountResponse>('GET', '/account', { fallbackCookies: session.fallbackCookies });
    const user = summarizeAccount(account, session.user.photoUrl, session.user.name);
    await writeSession({ ...session, user });
    return user;
  } catch (error) {
    if (error instanceof AppwriteError && error.code === 401) {
      await clearSession();
      return null;
    }
    return session.user;
  }
};

/** Opens Google's account picker in a Chrome window and returns the ID token and the nonce it was asked with. */
const requestGoogleIdToken = async (): Promise<{ idToken: string; nonce: string }> => {
  const nonce = randomHex(16);
  const url = new URL(GOOGLE_AUTH_URL);
  url.search = new URLSearchParams({
    client_id: GOOGLE_WEB_CLIENT_ID,
    response_type: 'id_token',
    redirect_uri: chrome.identity.getRedirectURL(),
    scope: 'openid email profile',
    nonce,
    prompt: 'select_account',
  }).toString();

  // A closed or refused Google window rejects here.
  const responseUrl = await chrome.identity.launchWebAuthFlow({ url: url.toString(), interactive: true });
  if (!responseUrl) throw new GoogleSignInError('Google sent nothing back.');
  const fragment = new URLSearchParams(new URL(responseUrl).hash.slice(1));
  const googleError = fragment.get('error');
  if (googleError) throw new GoogleSignInError(googleError === 'access_denied' ? 'Sign-in was cancelled.' : `Google said "${googleError}".`);
  const idToken = fragment.get('id_token');
  if (!idToken) throw new GoogleSignInError('Google sent no ID token.');
  return { idToken, nonce };
};

/** Drops the session on Appwrite's side, ignoring failures (it may be gone already). */
const deleteCurrentSession = async (fallbackCookies: string | null): Promise<void> => {
  try {
    await request('DELETE', '/account/sessions/current', { fallbackCookies });
  } catch {
    // Expired, already deleted or offline: the local copy is cleared either way.
  }
};

/** Closes any session this extension still holds, so a new log-in never joins another account. */
const dropPreviousSession = async (): Promise<void> => {
  const previous = await readSession();
  await deleteCurrentSession(previous?.fallbackCookies ?? null);
  await clearSession();
};

/**
 * Logs in with the email and password of a Dunkey account (the same accounts as
 * the app): POST /account/sessions/email. The password goes to Appwrite only
 * and is never stored.
 */
export const logInWithEmail = async (email: string, password: string): Promise<UserSummary> => {
  const missing = missingConfig();
  if (missing.length > 0) throw new MissingConfigError(missing);
  await dropPreviousSession();
  const { fallbackCookies } = await request('POST', '/account/sessions/email', { body: { email: email.trim(), password } });
  const { data: account } = await request<AccountResponse>('GET', '/account', { fallbackCookies });
  const user = summarizeAccount(account, null);
  await writeSession({ fallbackCookies, user });
  return user;
};

/**
 * Google sign-in through chrome.identity.launchWebAuthFlow (an ID token from the Google
 * web client), then into Appwrite with POST /account/sessions/id-token.
 */
export const signInWithGoogle = async (): Promise<UserSummary> => {
  const missing = missingConfig();
  if (missing.length > 0) throw new MissingConfigError(missing);
  if (!isGoogleConfigured()) throw new MissingConfigError(['GOOGLE_WEB_CLIENT_ID']);

  const { idToken, nonce } = await requestGoogleIdToken();
  const claims = readIdTokenClaims(idToken);
  if (claims.nonce !== nonce) throw new GoogleSignInError('Google answered for another sign-in. Try again.');

  // Appwrite attaches a new ID token session to any session the request still carries,
  // so a leftover one (another account, a cookie) is dropped first.
  await dropPreviousSession();

  const { fallbackCookies } = await request('POST', '/account/sessions/id-token', { body: { provider: 'google', idToken, nonce } });
  const { data: account } = await request<AccountResponse>('GET', '/account', { fallbackCookies });
  const user = summarizeAccount(account, claims.picture ?? null, claims.name);
  await writeSession({ fallbackCookies, user });
  return user;
};

export const signOut = async (): Promise<void> => {
  const session = await readSession();
  try {
    if (session) await deleteCurrentSession(session.fallbackCookies);
  } finally {
    await clearSession();
  }
};

export type CardSource = { url: string | null; title: string };

/** Writes one card from a web page. `text` must already be cleaned and within MAX_CARD_TEXT. */
export const addCard = (text: string, source: CardSource): Promise<string> =>
  asUser(async ({ fallbackCookies, user }) => {
    const now = Date.now();
    const card: RemoteFlashcard = {
      text,
      translations: '{}',
      bookId: '',
      bookTitle: '',
      startSec: 0,
      endSec: 0,
      sourceUrl: source.url?.slice(0, MAX_URL) ?? null,
      sourceTitle: source.title.slice(0, MAX_TITLE),
      origin: 'extension',
      imageFileId: null,
      imageProvider: null,
      imageSeed: null,
      intervalDays: null,
      dueAt: null,
      reviewedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const owner = `user:${user.uid}`;
    const { data } = await request<RowResponse>('POST', `/tablesdb/${DATABASE_ID}/tables/${FLASHCARDS_TABLE_ID}/rows`, {
      body: { rowId: newRowId(), data: card, permissions: [`read("${owner}")`, `update("${owner}")`, `delete("${owner}")`] },
      fallbackCookies,
    });
    return data.$id;
  });

/** The latest cards of the user. Row security returns only the user's own rows. */
export const readRecentCards = (): Promise<RecentCard[]> =>
  asUser(async ({ fallbackCookies }) => {
    const { data } = await request<RowListResponse>('GET', `/tablesdb/${DATABASE_ID}/tables/${FLASHCARDS_TABLE_ID}/rows`, {
      // Same JSON as Query.orderDesc('createdAt') and Query.limit(5) in the SDK.
      queries: [JSON.stringify({ method: 'orderDesc', attribute: 'createdAt' }), JSON.stringify({ method: 'limit', values: [RECENT_CARDS_COUNT] })],
      fallbackCookies,
    });
    return data.rows.map((row) => ({
      id: row.$id,
      text: row.text ?? '',
      sourceTitle: row.sourceTitle || row.bookTitle || '',
      sourceUrl: row.sourceUrl ?? null,
      createdAt: row.createdAt ?? 0,
    }));
  });
