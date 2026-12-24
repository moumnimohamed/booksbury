# Dunkey (booksbury)

Dunkey turns YouTube audiobook videos into audiobooks with chapters and a transcript, and turns the words you catch while listening into flashcards. A donkey mascot, Dunkey, keeps streaks, XP and levels. "Dunkey" is a working name: the repository, the package id and the URL scheme are still `booksbury`.

It reads the title, description and timestamps of a video, builds a chapter list, and plays the book with a background audio player that remembers where you stopped. While you listen, the text follows the voice. Select a word or a sentence and it becomes a flashcard, reviewed later with spaced repetition.

Browsing works without an account. Listening, making flashcards and catching words need a Google sign-in, because the flashcards live in your account (Appwrite) and follow you to every phone and to the Chrome extension (`apps/extension/`), which turns text selected on any website into a card.

## Requirements

- Node.js 22 or later (the unit tests use the built-in test runner with TypeScript type stripping)
- Android Studio with an emulator or device, or Xcode on macOS for iOS
- A development build. Background audio and lock screen controls rely on native configuration, so Expo Go is not enough.

## Getting started

The repo is an npm workspaces monorepo: the app in `apps/mobile`, the Chrome extension in `apps/extension`, and the code both share in `packages/shared`. Run `npm install` once at the repo root. It installs every workspace into one `node_modules` and links `@booksbury/shared` into both apps.

```bash
npm install

# Build and install the app on a device or emulator
npm run android
npm run ios

# Then start the dev server for later sessions
npm start
```

Every script below runs from the repo root. Each workspace also has its own scripts (`cd apps/mobile && npm start` works too).

| Script | What it does |
| --- | --- |
| `npm run lint` | ESLint with the Expo config, on the app |
| `npm run typecheck` | Strict TypeScript check of every workspace |
| `npm test` | Unit tests for the chapter, caption and URL parsers, the time helpers, the speech-to-text windows, the cover prompts, the review scheduling and the XP, level and streak rules |
| `npm run web` | Browser preview, useful for layout work |
| `npm run extension:build` | Builds the Chrome extension into `apps/extension/dist` (`extension:watch` rebuilds on change) |
| `npm run appwrite:setup` | Creates the Appwrite database, tables and bucket (see Appwrite setup) |

## How a book is made

1. Tap a book on Home or Search, or paste a YouTube link in "Add a book" (the round plus button on Home and Library).
2. The link is validated and the video id extracted.
3. Metadata is fetched (see "YouTube access" below). The audio download and the captions start right away.
4. Timestamps in the description become chapters. Without timestamps the book is a single chapter.
5. The book is saved on the device and opens on its player screen.
6. Listen. The player shows the text, from the captions or made on the phone (see "Speech-to-text").

## YouTube access

Dunkey uses [youtubei.js](https://github.com/LuanRT/YouTube.js) to talk to Innertube, the internal API that YouTube's own apps use. No account and no API key are needed.

| What | How |
| --- | --- |
| Metadata | Title, channel, full description, duration and thumbnail from the `VISIONOS` client. The publish date comes from a second, best-effort call with the `WEB` client. |
| Home and Search | Suggestions come from channels that publish public-domain LibriVox recordings (`apps/mobile/src/constants/openChannels.ts`): the official LibriVox channel and Greatest AudioBooks. Each genre searches inside these channels (`getChannel(id).search(...)`), keeps videos over 20 minutes and shows 5 per genre. Titles are cleaned ("Moby Dick by Herman Melville \| Full Audiobook" becomes the title and the author). Results are cached for the session. The "Autobiography" genre lists famous public-domain life stories (Franklin, Frederick Douglass, Helen Keller, Booker T. Washington, Mark Twain, Yogananda, Saint Augustine) and the "Arabic" genre lists chosen public-domain books from the same channels, read in Arabic first (Kalila wa Dimna), then English readings of Arab authors (Gibran, Ibn Battuta, Ibn Tufail, the Arabian Nights) (`openTitles` in `src/constants/categories.ts`). One exception: the "Palestine" genre lists famous Arabic books about Palestine (Kanafani, Radwa Ashour, Mourid Barghouti, Ibrahim Nasrallah, Emile Habibi). They are not in the public domain, so each title is searched on all of YouTube and its first full recording is kept, skipping summaries and reviews (`famousTitles` in `apps/mobile/src/constants/categories.ts`). A pasted link still imports any video, with a notice when it is not from an open channel. |
| Audio | The AAC (m4a) audio track of the video, downloaded into the app's documents folder in 10 MB ranged requests. It is stored as a regular file source. |
| Text | The captions of the video (written ones first, speech recognition otherwise), stored as one JSON file per book in `transcripts/`. Shown in the reader, where tapping a line plays from there. |

Things to know:

- Innertube is undocumented and changes without notice. In November 2026 only the `VISIONOS` client served whole audio files without a proof of origin (PO) token. `WEB`, `IOS` and `ANDROID_VR` were cut off after the first megabyte. If downloads start failing with 403, change `STREAM_CLIENT` in `apps/mobile/src/services/youtube/innertube.ts` first.
- Stream URLs are protected by a transform taken from YouTube's player script. youtubei.js extracts it, and `innertube.ts` runs it with the Function constructor, which Hermes supports.
- `react-native-url-polyfill` replaces the built-in React Native `URL`, which youtubei.js relies on heavily.
- Downloading YouTube content breaks YouTube's terms of service. Only download what you have the right to keep.
- On web, browsers block these requests (CORS), so search, import, download and text extraction only work in the native app.

Each book can also play from your own audio file or a direct audio link, attached from "…" then "Audio" on the player screen.

## Playback

Playback uses `expo-audio`, which ships with the Expo SDK.

- Audio keeps playing when the app is minimized, when the screen is locked and when another app is opened (foreground media service on Android, audio background mode on iOS).
- Lock screen and notification controls offer play, pause, a scrubber, and skip back and forward. The current chapter is shown as the title. Playback started from headphones or the notification also turns these controls on, so the media service keeps running with the screen locked.
- In the app: a chapter list, skip back and forward, seeking on the scrubber, and speeds from 0.75x to 2x (tap the speed in the player bar).
- Background playback only works in a development or release build. Expo Go does not carry the app's background audio configuration.
- A book is one continuous audio file and chapters are positions inside it. The next chapter therefore starts on its own.

Known limitation: lock screen "next track" and "previous track" buttons are not available. `expo-audio` only supports them for playlists of separate files, and a book here is a single file. Chapter navigation is done in the app.

### Persistence

The player service is a module-level singleton (`apps/mobile/src/services/audio/playerService.ts`). It does not depend on any screen being mounted.

The position is written to storage:

- every 5 seconds while playing,
- when playback pauses, is interrupted or ends,
- on every seek and speed change,
- when the app goes to the background.

On launch the last book, chapter, position and speed are restored, paused.

## Flashcard translation

Flashcards are translated with [google-translate-api-x](https://github.com/AidanWelch/google-translate-api), free and without a key. It calls the endpoint of the Google Translate web page: the text of the card is sent to Google, and the endpoint is not an official API, so it can be rate limited or change. Translations are saved on the cards and work offline afterwards. The target language is set in Profile ("Translate flashcards to"), the phone's language by default.

## Generated images

Flashcard photos and book covers are generated by AIs tried one after another: when one fails or is busy, the app calls the next one. The order is set in Profile > Pictures > AI order (arrows move an AI up or down). The default order is below.

| Order | AI | Open source | Limits seen in tests |
| --- | --- | --- | --- |
| 1 | [FLUX.1 schnell](https://huggingface.co/spaces/black-forest-labs/FLUX.1-schnell) on its Hugging Face demo | The model, Apache 2.0 | About 5 seconds. Two or three images a day without an account |
| 2 | [Z-Image Turbo](https://huggingface.co/spaces/Tongyi-MAI/Z-Image-Turbo) on its Hugging Face demo | The model, Apache 2.0 | About 10 seconds. Shares the same small daily allowance |
| 3 | [AI Horde](https://aihorde.net) | The network and its models | No daily limit, but a queue of seconds to a quarter of an hour. The app only waits when it is under 150 seconds |
| Then | The AIs you connect (below) | No | Paid per picture on your own account |

When an AI earlier in the order fails, the app says so: the toast reads "Painted by AI Horde" with the AIs that were skipped and why ("FLUX.1 schnell: free allowance used up"), and the AI order sheet shows each AI's last try. A fallback is never silent.

### Connect your own AI

Profile > Pictures > Connect an AI (also the last onboarding step) lists 16 paid AIs you can use with your own API key. The key is checked with the vendor, then kept in the phone's secure storage (`expo-secure-store`, one entry per AI). The vendor bills each picture to that account. A chat subscription (ChatGPT Plus, Gemini Advanced) does not include API use.

| Group | AIs |
| --- | --- |
| Popular | ChatGPT (OpenAI), Google Gemini (Nano Banana), Stability AI, FLUX Pro (Black Forest Labs), Ideogram, Leonardo AI, Recraft |
| China | Alibaba Qwen, ByteDance Seedream, Zhipu GLM |
| Others | xAI Grok, Krea, Picsart, Photoroom, Freepik (Magnific), Runway |

The list also names the products that cannot be connected and why: Midjourney (no API), Adobe Firefly (enterprise contract only), Canva (OAuth through a server), DALL·E (retired, replaced by ChatGPT's model), Remini, Lensa and Pixlr (no generation API). Fotor is left out because its size and template ids are not documented. The vendor calls are in `apps/mobile/src/services/cover/connectedAis.ts`. Each was checked to refuse a fake key, but none has painted a real picture in tests yet (no paid keys), so the first real call of each one is still to be confirmed.

Kids mode only uses the AIs that can filter unsafe pictures: AI Horde and the connected AIs whose vendors describe moderation (ChatGPT, Gemini, Ideogram, Stability, FLUX Pro, Runway, Leonardo). The prompt asks for a flat design vector scene that fills the whole picture, edge to edge (sky across the top, ground across the bottom), with bold vibrant colours and no outlines. It also tells the AI to avoid circles, badges and empty backgrounds, which these models tend to draw when asked for something "minimal". Each image is downloaded once and kept on the device.

- Flashcards: "Paint a photo" in the card's "…" menu, or "Generate" in the flashcard form. The text of the card is sent to the service.
- Books: the sparkles button on a Library row, or "Generate cover" in the book's "…" menu. The title and author are sent to the service, and the title is painted on the cover in bold rounded lettering. The cover is tall, like the covers on screen. "Use video thumbnail" goes back to the thumbnail and deletes the file.
- A book without a generated cover shows its whole video thumbnail over a blurred copy of itself, so nothing is cropped.
- Suggested books on Home and Search get a tall AI cover with their title, not the YouTube thumbnail. These covers are shared by every learner in Appwrite (the `suggestion_covers` table, files in `card-images` readable by anyone) and every phone reads them. They are painted by hand: while `CAN_EDIT_SUGGESTION_COVERS` (apps/mobile/src/constants/curation.ts) is `true`, each suggestion card has a sparkle button that paints a new cover and replaces the shared one. Nothing is painted in the background. When the covers are done, set it to `false`, set `ALLOW_SUGGESTION_COVER_EDITS` to `false` in scripts/setup-appwrite.mjs and run `npm run appwrite:setup`, so the covers can no longer be changed from the app. Until a book has a cover, the app draws one with its title and author. Covers of your own library books are only painted when you ask.
- The name of the AI is kept on each image (`provider`).
- When every service is busy, the app waits and goes through the chain once more if the wait is short, and shows a calm notice otherwise.
- The text sent in the prompt goes to whichever AI is tried. On AI Horde, volunteers run the computers that paint the image.
- Left out of the free chain on purpose: Pollinations (poor pictures), services that need a developer account key (Together AI, Hugging Face Inference), closed services (Kavel), models whose licence is not open source (Stable Diffusion 3.5, FLUX.1 dev), and the Qwen-Image demo, which refuses visitors without an account.
- The Hugging Face demos are public pages run by the model makers. Their inputs can change without notice, which would make that AI fail and the next one take over.

The prompts and sizes are in `apps/mobile/src/utils/coverPrompt.ts`. The AIs are in `apps/mobile/src/services/cover/imageProviders.ts` (add one by putting it in `IMAGE_PROVIDERS`), and the "try the next one" logic is in `apps/mobile/src/utils/imageProviderChain.ts`.

## Account and flashcard sync

The backend is [Appwrite](https://appwrite.io) (open source, BSD-3), on Appwrite Cloud or self-hosted. Accounts use an email and a password for now (Appwrite's built-in email accounts, on by default). Signing in is optional: the app opens a sign-in sheet when you play a book, add a flashcard or select text, and the action you started goes on once you are signed in. The onboarding offers it first, and Profile > Account signs in or out.

- The sign-in sheet has "Create account" (name, email, password of at least 8 characters) and "Log in". Appwrite keeps the session, and the app reads it at launch.
- Google sign-in is built but hidden: the "Continue with Google" button appears once `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is set. The phone then signs in with Google natively (`@react-native-google-signin`) and hands Google's ID token to Appwrite (`account.createIdTokenSession`). Apple sign-in can follow the same path later. The setup steps for Google are below.
- Password reset is not built yet: Appwrite sends a link that needs a web page to land on.
- Appwrite is the source of truth for flashcards: the `flashcards` table of the `dunkey` database, one row per card. Pictures go to the `card-images` bucket. The ids and columns are in `packages/shared/src/schema.ts`.
- The app keeps a local copy (AsyncStorage plus the image files) for speed and offline use. It reads the whole list at sign-in and when the app comes back to the foreground, and follows live changes with Appwrite Realtime, so cards made in Chrome or on another phone appear by themselves. Pictures made elsewhere are downloaded once.
- The cards made on the phone before the first sign-in are uploaded once.
- Signing out removes the cards from the phone. They come back on the next sign-in.
- Profile > Manage account (the last section) opens "Email, password and profile": change the email (with the current password), change the password, or "Delete profile", which deletes the account for good after an alert and the learner's email typed again as a signature. The app first deletes the account's flashcards and pictures with the learner's own session (the cards table has no owner column), then runs the Appwrite Function `functions/delete-account`, which deletes their progress, history, stats and settings and the user itself (`users.delete`). It reads the learner from the `x-appwrite-user-id` header, so nobody can delete someone else. The phone is cleared only once that worked. Covers painted for the suggested books stay, since every learner uses them. Signed out, that section offers "Delete data on this phone".
- Row and file security: any signed-in user may create, and each card and picture gets read, update and delete permissions for its owner only. The bucket accepts images up to 5 MB.
- The code is in `apps/mobile/src/services/appwrite/` (client, sign-in, sync), `apps/mobile/src/utils/flashcardRemote.ts` (the mapping, tested) and `apps/mobile/src/hooks/useAccountSync.ts`.

### Flashcard collections and CSV imports

Open **Library → Flashcards** on mobile or **My flashcards** on the web. Use the folder-plus button or **New collection** to create a collection. Pick a collection to add or import cards and study its deck. Edit a card to move it. The weekly reminder still covers every collection.

Existing cards, reader selections and Chrome extension cards belong to **Default** whenever `collectionId` is absent or null. Each account has its own Default. No card rows, file IDs or learning history need to be rewritten. Named collections are private rows in `dunkey.flashcard_collections`, so empty collections are kept too.

On an existing Appwrite installation, check that the public endpoint and project ID in `apps/mobile/.env.local` match the web project. Set the setup-only `APPWRITE_API_KEY` locally as described below and run `npm run appwrite:collections` once from the repository root. This adds only the optional column and the collection table. You can run it again safely. For a fresh project the regular setup already includes these changes. Keep the admin key out of public variables and remove it after setup.

For **Import CSV**, choose a UTF-8 file with `text,translation` or `front,back` columns. The header is optional for two-column files. Files with headers can include extra columns such as `sentence` and `words`; these are ignored. Leave the second field blank if you have no translation, keeping the comma. Comma, semicolon and tab separators are supported. [Download the example](apps/web/public/flashcards.csv).

```csv
text,translation
Bonjour,Hello
"Merci, mon ami","Thank you, my friend"
```

Review the destination, language, and paginated card preview before selecting Save. Arabic translations are detected from the CSV; otherwise mobile uses your Profile translation language and web lets you choose it during import. The limit is 250 cards and 1 MB per file, 250 cards per destination collection, and 2,000 characters per field. Parsing happens on the device. Only confirmed cards are sent to Appwrite. Web saves CSV cards in Function batches; mobile paces its writes under Appwrite's client rate limit. A 429 pauses and retries automatically. Keep the app open until saving finishes. Duplicate front and back pairs in the destination are skipped. If saving stops partway through, run the import again to finish.

### Appwrite setup (once)

1. Appwrite console: create a project. Under Overview > Platforms, add an Android app (and later an Apple app), with the id `com.booksbury.app`.
2. Create a server API key (Overview > API keys) with the `databases.write` and `buckets.write` scopes. Put it in `apps/mobile/.env.local` as `APPWRITE_API_KEY=...`, next to the endpoint and project ID, then create the database, table and bucket from the repo root with `npm run appwrite:setup`. The script can run again safely. `.env.local` is ignored by git. Remove the key from it once the setup is done.
3. Copy `apps/mobile/.env.example` to `apps/mobile/.env.local` and fill in the Appwrite endpoint and project ID.
4. Rebuild the development build (`npm run android` or `npm run ios`). The Appwrite SDK is a native module, so Expo Go cannot run it. The app reads `.env.local` when it is built.

Email and password accounts need nothing more: Appwrite turns them on by default (Auth > Settings).

### Google sign-in (later)

1. Google Cloud console > Credentials: create a "Web application" OAuth client, an Android client for `com.booksbury.app` with the SHA-1 of your debug and release keys (`keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android`, or `eas credentials`), and an iOS client for `com.booksbury.app`.
2. Appwrite console > Auth > Settings > Google: enter the web client's ID and secret, turn on native sign-in, and add the Android and iOS client IDs as native client IDs.
3. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (and `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`) in `apps/mobile/.env.local`. In `apps/mobile/app.json`, replace `REPLACE_WITH_IOS_CLIENT_ID` in `iosUrlScheme` with the reversed iOS client ID. Rebuild: the "Continue with Google" button then appears in the sign-in sheet.

The endpoint and project ID identify the project and are not secrets. The session and the permissions protect the data.

## Chrome extension

`apps/extension/` holds a Chrome extension (Manifest V3) that adds text selected on any website to your flashcards: right-click > "Add to Dunkey flashcards", or the small Dunkey button that appears next to a selection. It writes to the same Appwrite table, so the card shows up in the app at once. Build and setup steps are in `apps/extension/README.md`.

## Speech-to-text

Books without YouTube captions (or whose captions are refused) get their text from the audio itself, on the phone, with [whisper.rn](https://github.com/mybigday/whisper.rn) (whisper.cpp). Nothing is sent to a server.

- The audio must be saved on the phone (downloaded or picked). Direct links are not transcribed.
- The first run downloads a multilingual model from the whisper.cpp repository on Hugging Face: "Fast" (tiny, about 75 MB) or "Accurate" (base, about 142 MB, the default). Choose in Profile.
- whisper.rn only reads 16 kHz WAV, and a whole book would not fit in memory. The local Expo module `modules/audio-window` decodes one 5 minute window at a time (AVAssetReader on iOS, MediaExtractor and MediaCodec on Android) to a temporary WAV file.
- The window where you are listening is done first, then the ones after it, then the start of the book. The text appears window by window, and the work resumes from the gaps after a restart (`coveredRanges` in the transcript file).
- It runs while the app is open and pauses in the background. The screen stays awake during the job. Expect several minutes per hour of audio, depending on the phone.
- `whisper.rn` has no root entry in its package exports, so the app imports `whisper.rn/index`, and `tsconfig.json` maps that path to the package's type declarations. It also needs the `buffer` package, because its `safe-buffer` dependency imports Node's `buffer`.
- On Android, whisper.rn compiles whisper.cpp from source during the build, which needs Windows long paths too (see below).

## Building on Windows

Native Android builds can fail with `ninja: error: mkdir(...): No such file or directory`. React Native's C++ build creates paths longer than 260 characters, which Windows rejects unless long path support is enabled. A short project folder is not enough on its own. Enable long paths (`LongPathsEnabled` under `HKLM\SYSTEM\CurrentControlSet\Control\FileSystem`, administrator rights needed), or build in the cloud with EAS Build.

## Project structure

```text
DESIGN.md         The Dunkey design system: the source of truth for every screen
package.json      Workspace root: npm workspaces and the scripts that call into them
scripts/
  setup-appwrite.mjs  Creates the Appwrite backend shared by the app and the extension
packages/
  shared/         @booksbury/shared: the Appwrite schema (ids, row types, size limits)
apps/
  extension/      The Chrome extension that adds selected text as flashcards
  mobile/         The Expo app (the folders below are inside it)
```

```text
apps/mobile/
src/
  app/          Routes (Expo Router). Each file only re-exports a screen.
  screens/      Screen components
  components/   ui (base components of the design system), mascot, rewards,
                audiobook, player, navigation, flashcards
  theme/        tokens.ts: colours, spacing, radius, type styles, sizes
  hooks/        Reusable logic for screens (useTheme, useAudience, useRewards...)
  services/     audio, youtube, import, cover, appwrite, storage, transcript, translation. No React in here.
  store/        Zustand stores: library, progress, player, settings, flashcards, rewards, auth, suggestion covers...
  types/        Shared types
  utils/        Pure helpers (chapter parser, time, URLs, whisper segments, srs, rewards)
  constants/    Static data (genres, layout sizes)
modules/
  audio-window/ Local Expo module: decodes a window of audio to 16 kHz WAV
scripts/        generate-app-icons.mjs
tests/          Unit tests
metro.config.js Resolves @booksbury/shared from its folder (see the note in the file)
```

## Design

The app follows the Dunkey design system, written down in [DESIGN.md](DESIGN.md): one colour, a hard yellow (`sun400`, #ffcc00), on white, warm greys and ink. Glass only for the layers that float. Nunito for text, Baloo Bhaijaan 2 for Arabic (right-to-left). Think of a black-and-white notebook with one yellow highlighter.

### No UI library, no Tailwind

There is no design dependency. Everything is React Native `StyleSheet` styles reading tokens. The one UI helper from a package is [sonner-native](https://github.com/gunnartorfis/sonner-native) for toasts: it manages the queue, stacking and swipe to dismiss, and `ToastHost` dresses the toasts in the tokens. Call `toast.success`, `toast.info` or `toast.error` from anywhere.

- `apps/mobile/src/theme/tokens.ts` holds the tokens of DESIGN.md: light and dark colours, `space`, `radius`, `typography`, `sizes`.
- `useTheme()` returns the theme chosen in Profile (Light, Dark, or Auto, which follows the phone). `useAudience()` returns the mascot dial: Kids mode makes touch targets 56px instead of 48px and Dunkey bigger.
- `apps/mobile/src/components/ui/` holds the base components: `Screen`, `ScreenHeader`, `Box`, `Tap`, `Text`, `Button`, `IconButton`, `Icon`, `Chip`, `Tag`, `Card`, `Glass`, `ProgressBar`, `SegmentedControl`, `TextField`, `Sheet`, `Menu`, `Switch`, `Spinner`, `Divider`, `ToastHost`. They take tokens as props: `<Box row gap={3} p={4} bg="surface100" radius="lg">`, `<Text variant="headline" color="inkMuted">`.
- Icons come from [lucide-react-native](https://lucide.dev), imported one file per icon (`lucide-react-native/icons/play`) so only the icons in use are bundled. `Icon` draws them at 24px with a 2.2px stroke.
- `Glass` blurs what is behind it on iOS (expo-blur). Android has no live blur without wrapping the whole screen, so glass layers use the stronger fill there.
- Dunkey (`apps/mobile/src/components/mascot/Dunkey.tsx`) is a geometric SVG placeholder with four moods (chill, happy, cheer, sleepy), meant to brief an illustrator.

### Navigation

Four tabs in a floating glass bar (the active tab is a yellow pill), with the mini player above it. On iOS 26 and later the app keeps the system navigation in Liquid Glass instead: the native tab bar (expo-router NativeTabs) with the mini player as its bottom accessory, and native headers with glass buttons (Stack.Toolbar). The switch is `usesLiquidGlass` in `apps/mobile/src/constants/glass.ts`, and `ScreenHeader` handles both cases.

| Tab or screen | Content |
| --- | --- |
| Home | Streak and level chips, a greeting, a review card with Dunkey (cards due, time, XP to earn), genre chips, "Continue listening", one row per favourite genre |
| Search | One field for books, authors or a YouTube link. Genres, results from the library and YouTube |
| Library | Books (with filters, a status tag or an ink progress bar, a sparkle button that generates a cover) and Flashcards in a two-column grid (photo, quote, translation, listen and translate buttons). A floating "+" opens Study flashcards, Add a flashcard and Add a book |
| Profile | Dunkey, your name, level and XP bar. Account (sign in or out), theme (Light, Dark, Auto), Kids mode, speed, skip intervals, genres, translation language, speech-to-text model, AI order, connect an AI, delete all data |
| Book and Player | One screen: the cover line, the text of the chapter being played (the sentence being spoken in ink, the rest muted) and the glass audio player (scrubber, speed, skip, play, chapters, cards of this book). Opened from a book, or sliding up from the mini player. "…" holds search in text, the chapters, the text settings and the book options. Select text with the phone's own selection, then "Add to flashcards". Words already saved are underlined in yellow |
| New flashcard | Photo (chosen or generated), word or sentence, translation (typed or automatic), "Save card" |
| Study | Swipe review: right for "I remember", left for "not yet". A word remembered in three sessions in a row is known. `?deck=weekly` opens only the words to review |
| Progress, Words gained | Stats per week, month or year, and the known words with "Study again" (Profile > Learning) |
| Onboarding | First launch: four animated intro pages swiped like a book (`react-native-reanimated-carousel`: Dunkey's big head saying hello, the Picture Superiority Effect, the Chrome extension acted out, a sample progress chart), then three steps: the account ("Create an account or log in" or "Not now"), favourite genres, and who paints the pictures, with a real AI-painted demo card (`assets/onboarding/`, painted by `apps/mobile/scripts/paint-onboarding-demo.mjs`). Every page has a title, a subtitle and a picture. From Profile it only edits the genres |

Each book screen opens once per book (`getId` on the stack screens), and the player, study, import and onboarding screens can only be open once (`dangerouslySingular`), so a double tap never stacks copies.

Menus (chapters, book options, reader menu, text search, Profile choices) are `Sheet`s drawn by the screen rather than navigation routes, so a menu that leads to another swaps its content instead of stacking a second sheet.

### Learning with swipes

Study is a swipe review: one card at a time, right for "I remember", left for "not yet", or the two buttons under the deck.

- The rules are in `apps/mobile/src/utils/learning.ts` (tested in `tests/learning.test.mjs`). A card without progress is new. A right swipe counts once per session. Three sessions in a row remembered make a word known: it leaves the deck and joins Words gained (Profile > Learning, or the end of a session). A left swipe resets the count and marks the card to review. "Study again" sends a known word back.
- Each card shows once per session, the cards to review first, then the ones being learned, then the new ones. `/study?deck=weekly` shows only the cards to review.
- Every swipe is saved on the phone first, then sent to Appwrite through a queue that retries with a growing wait (`apps/mobile/src/store/learningStore.ts`, `src/utils/outbox.ts`), so a swipe made offline is never lost. The queue is sent after each swipe, when the app comes back to the foreground, and at sign-in.
- Appwrite tables: `card_progress` (one row per card), `review_events` (one row per swipe, append only), `daily_stats` (one row per learner and day) and `user_settings`. Each learner reads and writes only their own rows.
- Stats (Profile > Learning > Progress): known, learning, to review and total, then per week, month or year the new words known (bars) and the words still to remember (a line), with a swipeable pager (react-native-reanimated-carousel) and react-native-gifted-charts. Appwrite cannot group rows, so the Appwrite Function `functions/review-stats` adds each saved swipe to that day's totals in `daily_stats`. It runs on each new `review_events` row, so a swipe counts exactly once. `npm run appwrite:setup` creates and deploys it (the key needs the functions.write scope, and `-- --deploy-function` uploads new code).
- Mobile's weekly reminder is a local notification (expo-notifications), offered after the first finished session and set in Profile > Learning > Weekly reminder. It says how many words wait for a review, opens the weekly deck when tapped, and is removed when nothing is to review. Its count is the one the phone knew when the app was last open. The web app can also send browser push reminders using the same Appwrite weekday and time. Its Appwrite Function checks due reminders hourly; see [web reminder setup](apps/web/README.md#web-weekly-reminders).
- The older spaced repetition fields of a card (`intervalDays`, `dueAt`, `reviewedAt`) stay in the data but are no longer used.

### Review, XP, levels and streaks

- Each swipe in a review earns XP, as reviews did before (see "Learning with swipes").
- XP is in `apps/mobile/src/utils/rewards.ts` and `apps/mobile/src/store/rewardStore.ts`: 10 per reviewed card, 5 per card created, 25 per chapter listened to its end (a skipped chapter earns nothing, and each chapter pays once). Levels: Foal, Trotter (100 XP), Scholar donkey (300), Caravan leader (700), then one level every 600 XP.
- A streak counts the days in a row with some XP. It survives until the end of the next day. After a missed day the chip turns neutral and Dunkey is sleepy, without blame.
- Kids mode (Profile) is the mascot dial of DESIGN.md: bigger touch targets, a bigger Dunkey with speech bubbles, playback pauses while selecting text, and generated images use the safe-content filter of the image service.

The app icon (Dunkey on white) and the splash image (Dunkey on the brand yellow) are drawn by `npm run icons -w @booksbury/mobile` (`apps/mobile/scripts/generate-app-icons.mjs`), which mirrors the shapes of `Dunkey.tsx`. Run it again when the mascot changes.

Not built yet, because they need services that are still open decisions: "Define" on a selected word, and a daily quota for generated images.

## Storage

AsyncStorage holds everything on the phone: one key per book, a small index for ordering, one key for listening progress, one for the last player session, one for settings, the local copy of the flashcards and the suggestion covers. Audio files, transcripts and images are stored on the file system. Books reference their audio by file name. AI keys are in the secure storage. Flashcards of a signed-in account live in Appwrite (see "Account and flashcard sync").
