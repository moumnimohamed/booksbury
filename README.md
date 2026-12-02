# Dunkey (booksbury)

Dunkey turns YouTube audiobook videos into audiobooks with chapters and a transcript, and turns the words you catch while listening into flashcards. A donkey mascot, Dunkey, keeps streaks, XP and levels. "Dunkey" is a working name: the repository, the package id and the URL scheme are still `booksbury`.

It reads the title, description and timestamps of a video, builds a chapter list, and plays the book with a background audio player that remembers where you stopped. While you listen, the text follows the voice. Select a word or a sentence and it becomes a flashcard, reviewed later with spaced repetition.

The app works locally. No account is needed.

## Requirements

- Node.js 22 or later (the unit tests use the built-in test runner with TypeScript type stripping)
- Android Studio with an emulator or device, or Xcode on macOS for iOS
- A development build. Background audio and lock screen controls rely on native configuration, so Expo Go is not enough.

## Getting started

```bash
npm install

# Build and install the app on a device or emulator
npm run android
npm run ios

# Then start the dev server for later sessions
npm start
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run lint` | ESLint with the Expo config |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Unit tests for the chapter, caption and URL parsers, the time helpers, the speech-to-text windows, the cover prompts, the review scheduling and the XP, level and streak rules |
| `npm run web` | Browser preview, useful for layout work |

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
| Home and Search | `search` with the "video" and "over 20 minutes" filters. Results are cached for the session. Adding a search result fetches its full description first, so chapters are detected. |
| Audio | The AAC (m4a) audio track of the video, downloaded into the app's documents folder in 10 MB ranged requests. It is stored as a regular file source. |
| Text | The captions of the video (written ones first, speech recognition otherwise), stored as one JSON file per book in `transcripts/`. Shown in the reader, where tapping a line plays from there. |

Things to know:

- Innertube is undocumented and changes without notice. In November 2026 only the `VISIONOS` client served whole audio files without a proof of origin (PO) token. `WEB`, `IOS` and `ANDROID_VR` were cut off after the first megabyte. If downloads start failing with 403, change `STREAM_CLIENT` in `src/services/youtube/innertube.ts` first.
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

The player service is a module-level singleton (`src/services/audio/playerService.ts`). It does not depend on any screen being mounted.

The position is written to storage:

- every 5 seconds while playing,
- when playback pauses, is interrupted or ends,
- on every seek and speed change,
- when the app goes to the background.

On launch the last book, chapter, position and speed are restored, paused.

## Flashcard translation

Flashcards are translated with [google-translate-api-x](https://github.com/AidanWelch/google-translate-api), free and without a key. It calls the endpoint of the Google Translate web page: the text of the card is sent to Google, and the endpoint is not an official API, so it can be rate limited or change. Translations are saved on the cards and work offline afterwards. The target language is set in Profile ("Translate flashcards to"), the phone's language by default.

## Generated images

Flashcard photos and book covers can be generated by [Pollinations](https://pollinations.ai), a free and open source image service that needs no account. The prompt asks for a flat vector illustration in the style of Dunkey the mascot: simple rounded shapes, solid colours, warm greys and cream with one yellow accent. Each image is downloaded once and kept on the device.

- Flashcards: "Paint a photo" in the card's "…" menu, or "Generate" in the flashcard form. The text of the card is sent to the service.
- Books: the sparkles button on a Library row, or "Generate cover" in the book's "…" menu. The title and author are sent to the service, and the title is painted on the cover in bold rounded lettering. The cover is tall, like the covers on screen. "Use video thumbnail" goes back to the thumbnail and deletes the file.
- A book without a generated cover shows its whole video thumbnail over a blurred copy of itself, so nothing is cropped.
- Without a key the service allows one image every 45 seconds per IP address. The app waits and retries once when the wait is short, and shows a message otherwise.

The prompts and sizes are in `src/utils/coverPrompt.ts`, the provider in `src/services/cover/coverService.ts`.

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
DESIGN.md       The Dunkey design system: the source of truth for every screen
src/
  app/          Routes (Expo Router). Each file only re-exports a screen.
  screens/      Screen components
  components/   ui (base components of the design system), mascot, rewards,
                audiobook, player, navigation, flashcards
  theme/        tokens.ts: colours, spacing, radius, type styles, sizes
  hooks/        Reusable logic for screens (useTheme, useAudience, useRewards...)
  services/     audio, youtube, import, cover, storage, transcript, translation. No React in here.
  store/        Zustand stores: library, progress, player, settings, flashcards, rewards, toast...
  types/        Shared types
  utils/        Pure helpers (chapter parser, time, URLs, whisper segments, srs, rewards)
  constants/    Static data (genres, layout sizes)
modules/
  audio-window/ Local Expo module: decodes a window of audio to 16 kHz WAV
tests/          Unit tests
```

## Design

The app follows the Dunkey design system, written down in [DESIGN.md](DESIGN.md): one colour, a hard yellow (`sun400`, #ffcc00), on white, warm greys and ink. Glass only for the layers that float. Nunito for text, Baloo Bhaijaan 2 for Arabic (right-to-left). Think of a black-and-white notebook with one yellow highlighter.

### No UI library, no Tailwind

There is no design dependency. Everything is React Native `StyleSheet` styles reading tokens.

- `src/theme/tokens.ts` holds the tokens of DESIGN.md: light and dark colours, `space`, `radius`, `typography`, `sizes`.
- `useTheme()` returns the theme chosen in Profile (Light, Dark, or Auto, which follows the phone). `useAudience()` returns the mascot dial: Kids mode makes touch targets 56px instead of 48px and Dunkey bigger.
- `src/components/ui/` holds the base components: `Screen`, `ScreenHeader`, `Box`, `Tap`, `Text`, `Button`, `IconButton`, `Icon`, `Chip`, `Tag`, `Card`, `Glass`, `ProgressBar`, `SegmentedControl`, `TextField`, `Sheet`, `Menu`, `Switch`, `Spinner`, `Divider`, `ToastHost`. They take tokens as props: `<Box row gap={3} p={4} bg="surface100" radius="lg">`, `<Text variant="headline" color="inkMuted">`.
- Icons come from [lucide-react-native](https://lucide.dev), imported one file per icon (`lucide-react-native/icons/play`) so only the icons in use are bundled. `Icon` draws them at 24px with a 2.2px stroke.
- `Glass` blurs what is behind it on iOS (expo-blur). Android has no live blur without wrapping the whole screen, so glass layers use the stronger fill there.
- Dunkey (`src/components/mascot/Dunkey.tsx`) is a geometric SVG placeholder with four moods (chill, happy, cheer, sleepy), meant to brief an illustrator.

### Navigation

Four tabs in a floating glass bar (the active tab is a yellow pill), with the mini player above it. On iOS 26 and later the app keeps the system navigation in Liquid Glass instead: the native tab bar (expo-router NativeTabs) with the mini player as its bottom accessory, and native headers with glass buttons (Stack.Toolbar). The switch is `usesLiquidGlass` in `src/constants/glass.ts`, and `ScreenHeader` handles both cases.

| Tab or screen | Content |
| --- | --- |
| Home | Streak and level chips, a greeting, a review card with Dunkey (cards due, time, XP to earn), genre chips, "Continue listening", one row per favourite genre |
| Search | One field for books, authors or a YouTube link. Genres, results from the library and YouTube |
| Library | Books (with filters, a status tag or an ink progress bar, a sparkle button that generates a cover) and Flashcards in a two-column grid (photo, quote, translation, listen and translate buttons). A floating "+" opens Study flashcards, Add a flashcard and Add a book |
| Profile | Dunkey, your name, level and XP bar. Theme (Light, Dark, Auto), Kids mode, speed, skip intervals, genres, translation language, speech-to-text model, delete all data |
| Book and Player | One screen: the cover line, the text of the chapter being played (the sentence being spoken in ink, the rest muted) and the glass audio player (scrubber, speed, skip, play, chapters, cards of this book). Opened from a book, or sliding up from the mini player. "…" holds search in text, the chapters, the text settings and the book options. Select text with the phone's own selection, then "Add to flashcards". Words already saved are underlined in yellow |
| New flashcard | Photo (chosen or generated), word or sentence, translation (typed or automatic), "Save card" |
| Study | Spaced repetition: flip the card, then rate it Again, Hard, Good or Easy. Each button shows when the card comes back |
| Onboarding | First launch genre picker, also reachable from Profile |

Each book screen opens once per book (`getId` on the stack screens), and the player, study, import and onboarding screens can only be open once (`dangerouslySingular`), so a double tap never stacks copies.

Menus (chapters, book options, reader menu, text search, Profile choices) are `Sheet`s drawn by the screen rather than navigation routes, so a menu that leads to another swaps its content instead of stacking a second sheet.

### Review, XP, levels and streaks

- Review scheduling is in `src/utils/srs.ts`. A new card comes back after 1 day (Hard), 3 days (Good) or 7 days (Easy). Later, the interval grows by 1.2, 2.5 or 4 times. "Again" brings the card back in 10 minutes. A card never reviewed is due at once.
- XP is in `src/utils/rewards.ts` and `src/store/rewardStore.ts`: 10 per reviewed card, 5 per card created, 25 per chapter listened to its end (a skipped chapter earns nothing, and each chapter pays once). Levels: Foal, Trotter (100 XP), Scholar donkey (300), Caravan leader (700), then one level every 600 XP.
- A streak counts the days in a row with some XP. It survives until the end of the next day. After a missed day the chip turns neutral and Dunkey is sleepy, without blame.
- Kids mode (Profile) is the mascot dial of DESIGN.md: bigger touch targets, a bigger Dunkey with speech bubbles, playback pauses while selecting text, and generated images use the safe-content filter of the image service.

The app icon (Dunkey on white) and the splash image (Dunkey on the brand yellow) are drawn by `npm run icons` (`scripts/generate-app-icons.mjs`), which mirrors the shapes of `Dunkey.tsx`. Run it again when the mascot changes.

Not built yet, because they need services that are still open decisions: "Define" on a selected word, and a daily quota for generated images.

## Storage

AsyncStorage holds everything: one key per book, a small index for ordering, one key for listening progress, one for the last player session, and one for settings. Audio files and transcripts are stored on the file system. Books reference their audio by file name.
