# Dunkey for Chrome

Select text on any web page and add it to your Dunkey flashcards. The cards land in the same Appwrite account as the Dunkey app, so they show up on your phone under Library > Flashcards.

## What it does

- Right-click a selection and pick "Add to Dunkey flashcards". A small toast in the bottom-right corner says "Added to Dunkey" (or what went wrong).
- Select text and a round yellow Dunkey button appears at the end of the selection. Click it to add the card. It hides when you scroll, click elsewhere, press Escape or clear the selection. It never appears in text fields or editable areas.
- The toolbar popup signs you in with Google, shows your 5 latest cards and has a switch to turn the floating button off.

A selection longer than 2,000 characters (the card limit of the app and of the `text` column in Appwrite) still gets the button, greyed out, with a tooltip that gives the count. The right-click menu answers with a "Too long for a card" toast.

If you add a card while signed out, Dunkey keeps it for the browser session, opens the sign-in popup (or a sign-in tab on Chrome versions that cannot open the popup from code) and saves the card as soon as you sign in.

## Install for development

You need Node.js 22 or later and Google Chrome.

The extension is one workspace of the monorepo. Install once from the repo root, then build from there or from this folder:

```sh
npm install                 # at the repo root, installs every workspace
npm run extension:build     # or: cd apps/extension && npm run build
```

Then open `chrome://extensions`, turn on Developer mode, click "Load unpacked" and pick the `apps/extension/dist` folder.

The build works without any settings, but sign-in stays off and the popup says the build is not set up until you follow the one-time setup below.

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run watch` | Rebuilds `dist/` on every change in `src/`. Click the reload arrow on the extension card in `chrome://extensions` afterwards. |
| `npm run typecheck` | Runs `tsc --noEmit` (strict). |
| `npm run icons` | Redraws `static/icons/icon16.png` to `icon128.png` (Dunkey on a yellow rounded square). |
| `npm run key` | Creates the extension key once and prints the extension id and the Google redirect URI (see below). |

## One-time setup

The extension needs three settings at build time and a fixed extension id.

| Setting | Where it comes from |
| --- | --- |
| `APPWRITE_ENDPOINT` | Appwrite console > Settings, the API endpoint, like `https://fra.cloud.appwrite.io/v1` |
| `APPWRITE_PROJECT_ID` | Appwrite console > Settings, the project ID |
| `GOOGLE_WEB_CLIENT_ID` | Google Cloud console, the "Web application" OAuth client used by Appwrite's Google provider (step 3) |
| `"key"` in `static/manifest.json` | Step 1, `npm run key` |

All of them are public identifiers, not secrets. Appwrite's row permissions are what keep each user's cards private.

### 1. Give the extension a fixed id

The Google redirect URI and the Appwrite platform are both tied to the extension id. Without a `key`, Chrome derives the id of an unpacked extension from its folder path, so it changes from one machine to the next.

```sh
npm run key
```

This creates `apps/extension/key.pem` (the private half, ignored by git, keep a copy somewhere safe), writes the matching public key into `"key"` in `static/manifest.json` and prints the extension id (32 letters from a to p) and the redirect URI `https://<extension-id>.chromiumapp.org/`. Run `npm run build`, reload the extension in `chrome://extensions` and check that the id on its card matches the printed one.

The build leaves `"key"` out of `dist/manifest.json` while it is still the placeholder, because Chrome refuses to load a manifest with an invalid key. For a quick try you can skip this step: load `dist/` unpacked once and read the id from the extension card. That id only holds for that folder on that machine.

### 2. Prepare the Appwrite project

1. Create the database, table and bucket from the repo root if they do not exist yet: `npm run appwrite:setup` (see `scripts/setup-appwrite.mjs`).
2. In the Appwrite console, open the project > Overview > Platforms > Add platform, and pick Web (there is no separate extension type, and the framework it asks for does not matter). Enter the bare extension id from step 1 as the hostname (no `chrome-extension://` in front). The console then shows a starter guide for a web app (`.env`, `pnpm dev`): it is not needed for the extension. Requests from the extension carry the origin `chrome-extension://<extension-id>`, and until it is registered Appwrite refuses them. Checked on a live project in December 2026: the answer was 403 `general_unknown_origin`, "Invalid Origin. Register your new client (<extension-id>) as a new Web (Chrome Extension) platform on your project console dashboard".
3. Open Auth > Settings (or Auth > OAuth2 providers), open Google, and fill in the client id and secret of the Google web client from step 3. The extension signs in with a Google ID token (`POST /account/sessions/id-token`), which Appwrite only accepts when native sign-in is on for the provider. That setting is separate from the browser OAuth toggle. To be confirmed in the console: the exact label of that switch. Only needed for Google sign-in: email and password work without it.

### 3. Set up the Google client

1. Open [Google Cloud console > APIs and services > Credentials](https://console.cloud.google.com/apis/credentials) in the project that holds the Google client of Appwrite's Google provider.
2. If Google asks for it, set up the OAuth consent screen first (app name "Dunkey", scopes `openid`, `email`, `profile`). While the app is in Testing, add your Google account as a test user.
3. Open the OAuth client of type "Web application" that Appwrite uses (or create one and paste its id and secret into Appwrite's Google provider).
4. Under "Authorized redirect URIs", add `https://<extension-id>.chromiumapp.org/` with the id from step 1 (the trailing slash matters). Keep Appwrite's own redirect URI there too if the app uses the browser flow.
5. Copy the client id (it ends in `.apps.googleusercontent.com`). It goes into `GOOGLE_WEB_CLIENT_ID`.

### 4. Build with the settings

Copy `.env.example` to `.env.local` in `apps/extension/` and fill it in:

```sh
APPWRITE_ENDPOINT=https://fra.cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=your-project-id
GOOGLE_WEB_CLIENT_ID=1234-abcd.apps.googleusercontent.com
```

`.env.local` is ignored by git (the root `.gitignore` ignores `.env*.local`). Environment variables with the same names win over the file. Then run `npm run build` and reload the extension. The build prints a warning for each missing setting.

The manifest allows Appwrite Cloud (`https://*.cloud.appwrite.io/*`) in `host_permissions`. For a self-hosted Appwrite, the build adds the origin of `APPWRITE_ENDPOINT` to `host_permissions` in `dist/manifest.json` and says so. Appwrite sessions need an `https` endpoint.

## How sign-in works

The extension uses the same Appwrite accounts as the Dunkey app.

1. Email and password, the default. The popup sends them to the background worker, which calls `POST /account/sessions/email` and then `GET /account`. The password goes to Appwrite only and is never stored. There is no sign-up in the extension: an account is created in the app. Appwrite turns email and password accounts on by default (Auth > Settings).
2. Google, once `GOOGLE_WEB_CLIENT_ID` is set. The button then shows under the form. The worker opens Google's account picker with `chrome.identity.launchWebAuthFlow`, asking for an ID token (`response_type=id_token`) with a random nonce, and Google redirects to `https://<extension-id>.chromiumapp.org/#id_token=...`. The worker checks the nonce in the token, then calls `POST /account/sessions/id-token` with `{ provider: 'google', idToken, nonce }`. Appwrite checks the token against the Google client of its provider and creates (or finds) the user by email.
3. Either way, any session the extension still holds is closed first, so a new log-in never joins another account. Appwrite's answer carries the session in the `X-Fallback-Cookies` header, the same fallback the official SDKs use when cookies are not an option. The worker keeps it in `chrome.storage.local` and sends it back as the `X-Fallback-Cookies` header on every call (with `credentials: 'include'` as well). It survives the worker being stopped and Chrome restarting.
4. Signing out calls `DELETE /account/sessions/current` and clears the stored session. A call answered with 401 by a session that `GET /account` also refuses clears it too, and the popup shows the log-in again.

## How cards reach the app

Each card is one row in the `flashcards` table of the `dunkey` database, the same contract as the app (`packages/shared/src/schema.ts`, imported by both as `@booksbury/shared`). The row id looks like `web_<time>_<random>` and the row gets read, update and delete permissions for its owner only (`user:<uid>`). The extension writes:

| Column | Value |
| --- | --- |
| `text` | The selection, whitespace collapsed and trimmed, at most 2,000 characters |
| `origin` | `'extension'` |
| `sourceUrl`, `sourceTitle` | The page address (at most 2,000 characters) and title (at most 300, the host name when the page has no title) |
| `bookId`, `bookTitle` | `''` |
| `startSec`, `endSec` | `0` |
| `translations` | `'{}'` |
| `imageFileId`, `imageProvider`, `imageSeed` | `null` |
| `intervalDays`, `dueAt`, `reviewedAt` | `null` (the card is new, the app schedules it after the first review) |
| `createdAt`, `updatedAt` | `Date.now()` |

Log in to the Dunkey app with the same account and the cards appear in Library > Flashcards.

## Privacy

When you add a card, the extension sends the selected text, the page address and the page title to the Dunkey Appwrite project, under your user id. The row permissions let only you read or change them. Nothing is sent for selections you do not add. The content script runs on every page only to draw the floating button and the toasts, it reads the selection locally and does not record your browsing.

The popup loads your Google profile photo from Google's servers (its address comes from the Google ID token). The Nunito font and every script are bundled in the extension, nothing else is loaded from the network.

## Publish to the Chrome Web Store

`npm run package` builds the extension and zips it into `release/dunkey-extension-<version>.zip`. The store refuses a new item whose manifest has a `key` field, so this build leaves it out. Your local `dist/` keeps it: run `npm run build` again after packaging if Chrome loads the extension from `dist/`.

First upload only: `npm run package -- --first-upload` also puts `key.pem` at the root of the zip. The store then uses it, so the extension keeps the id that the Appwrite Web platform and the Google redirect URI already know. This is forum practice, not a documented rule. If the store shows another id after the upload, add that id as a new Web platform in Appwrite (and, with Google sign-in, its `https://<id>.chromiumapp.org/` redirect URI). Upload that zip to the store and nowhere else: it holds the private key. Later updates use the plain zip, after raising `version` in `static/manifest.json`.

In the [developer dashboard](https://chrome.google.com/webstore/devconsole) (one-time USD 5 registration):

1. New item, upload the zip.
2. Store listing: the texts are in `store/listing.md`. The screenshots and the small promo tile come from `npm run store-images` (rendered from `store/*.html` with headless Chrome, into `release/store-images/`).
3. Privacy: the privacy policy is `PRIVACY.md`. Once pushed, its URL is https://github.com/moumnimohamed/booksbury/blob/master/apps/extension/PRIVACY.md. The data used: "Personally identifiable information" (the account email) and "Website content" (the selected text, page address and title). Not sold, not used for anything but the flashcards.
4. Single purpose: "Save text selected on a web page as a flashcard in the user's Dunkey account."
5. Permission justifications:

| Permission | Why |
| --- | --- |
| Content script on all sites | Shows the yellow "Add" button next to a text selection on any page the user reads. It reads the selection locally and sends nothing until the user taps the button. |
| `contextMenus` | The right-click "Add to Dunkey flashcards" entry for a selection. |
| `activeTab`, `scripting` | Injects the content script into a tab that was open before the install, after the user right-clicks a selection there. |
| `storage` | Keeps the sign-in session and the floating button setting. |
| `identity` | Google sign-in through `launchWebAuthFlow`. |
| Host `https://*.cloud.appwrite.io/*` | The Appwrite project that stores the user's account and flashcards. |

A content script on all sites means a longer review than for a small extension, often a few days.

## How it is built

| File | Role |
| --- | --- |
| `src/background.ts` | Service worker (ES module). Owns Appwrite, the right-click menu, every write and the sign-in. |
| `src/appwrite.ts` | Small Appwrite REST client over `fetch`: Google ID token sign-in, session storage, the flashcards table. |
| `src/content.ts` | Floating button and toasts, in a closed Shadow DOM so page styles and the extension never affect each other. |
| `src/popup.ts`, `static/popup.html`, `static/popup.css` | The toolbar popup. It talks to the background by messages and holds no Appwrite code. |
| `@booksbury/shared` | The Appwrite contract shared with the app (`packages/shared/src/schema.ts` at the repo root). |
| `src/config.ts` | Appwrite endpoint, project id and Google client id, filled in by the build. |
| `scripts/build.mjs` | esbuild bundles the three entry points into `dist/` (ESM for the worker, IIFE for the content script and popup), injects the settings and copies `static/` and the fonts. |

Some choices worth knowing:

- There is no Appwrite SDK in the bundle. The web SDK keeps its session fallback in `window.localStorage`, and a Manifest V3 service worker has no `window`. The extension needs four calls, so `src/appwrite.ts` sends them with `fetch`, in the same shape as the SDK (list queries go as `queries[0]=...&queries[1]=...` JSON strings).
- `chrome.identity.getAuthToken` only returns a Google access token, and Appwrite's ID token session needs an ID token, so the sign-in uses `launchWebAuthFlow` with the Google web client instead. It works in Chrome without a signed-in Chrome profile.
- The sign-in runs in the background worker, not in the popup. The Google window can close the popup, and the sign-in still finishes.
- Pages opened before the extension was installed or reloaded have no content script. The right-click path injects it on demand (`activeTab` + `scripting`). Where no script may run (the Chrome Web Store, the PDF viewer), the toolbar icon shows a short badge instead of a toast.

## Sources

- Chrome identity API (`launchWebAuthFlow`, `getRedirectURL`): https://developer.chrome.com/docs/extensions/reference/api/identity
- Manifest `key`: https://developer.chrome.com/docs/extensions/reference/manifest/key
- Chromium extensions forum, "key field is not allowed in manifest": https://groups.google.com/a/chromium.org/g/chromium-extensions/c/x_NBS6_-NKs
- Chromium extensions forum, keeping the extension id: https://groups.google.com/a/chromium.org/g/chromium-extensions/c/Su50pbNzRms
- Google OpenID Connect (ID token, nonce): https://developers.google.com/identity/openid-connect/openid-connect
- Appwrite REST API: https://appwrite.io/docs/apis/rest
- Appwrite TablesDB rows: https://appwrite.io/docs/products/databases/tablesdb/rows
- Appwrite platforms: https://appwrite.io/docs/partners/project/platforms
- Appwrite forum, Chrome extension as a Web platform: https://appwrite.io/threads/1399504560460009573
