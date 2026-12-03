/**
 * Appwrite project and Google client of this build. scripts/build.mjs fills them
 * from the env vars APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID and GOOGLE_WEB_CLIENT_ID
 * (or chrome-extension/.env.local). They are public identifiers, not secrets:
 * Appwrite's row permissions keep each user's cards private.
 */

// Replaced by esbuild `define` with a string literal, or `undefined` when the env var is not set.
declare const __APPWRITE_ENDPOINT__: string | undefined;
declare const __APPWRITE_PROJECT_ID__: string | undefined;
declare const __GOOGLE_WEB_CLIENT_ID__: string | undefined;

const PLACEHOLDER_PREFIX = 'REPLACE_WITH_';

/** Like `https://fra.cloud.appwrite.io/v1`, without a trailing slash. */
export const APPWRITE_ENDPOINT = (__APPWRITE_ENDPOINT__ ?? 'REPLACE_WITH_APPWRITE_ENDPOINT').replace(/\/+$/, '');
export const APPWRITE_PROJECT_ID = __APPWRITE_PROJECT_ID__ ?? 'REPLACE_WITH_APPWRITE_PROJECT_ID';
/** The Google "Web application" OAuth client, the same one as in Appwrite's Google provider. */
export const GOOGLE_WEB_CLIENT_ID = __GOOGLE_WEB_CLIENT_ID__ ?? 'REPLACE_WITH_GOOGLE_WEB_CLIENT_ID';

/** Names of the settings this build is missing, empty when it is ready to sign in. */
export const missingConfig = (): string[] =>
  Object.entries({ APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, GOOGLE_WEB_CLIENT_ID })
    .filter(([, value]) => value.startsWith(PLACEHOLDER_PREFIX))
    .map(([name]) => name);
