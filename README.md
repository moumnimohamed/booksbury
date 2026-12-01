# Booksbury

Booksbury turns YouTube audiobook videos into structured audiobooks with chapters. It reads the title, description and timestamps of a video, builds a chapter list, and plays the book with a background audio player that remembers where you stopped.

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
| `npm test` | Unit tests for the chapter, caption and URL parsers, the time helpers, the waveform and the speech-to-text windows |
| `npm run web` | Browser preview, useful for layout work |

## How a book is made

1. Tap a book on Home or Search, or paste a YouTube link in "Add a book" (the round plus button on Home and Library).
2. The link is validated and the video id extracted.
3. Metadata is fetched (see "YouTube access" below). The audio download and the captions start right away.
4. Timestamps in the description become chapters. Without timestamps the book is a single chapter.
5. The book is saved on the device and opens on its player screen.
6. Listen. "Read along" shows the text, from the captions or made on the phone (see "Speech-to-text").

## YouTube access

Booksbury uses [youtubei.js](https://github.com/LuanRT/YouTube.js) to talk to Innertube, the internal API that YouTube's own apps use. No account and no API key are needed.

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
- In the app: a chapter list, skip back and forward, seeking on the waveform, and speeds from 0.75x to 2x (tap the speed in the player bar).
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

## Flashcard paintings

Books always show their video thumbnail. Flashcards can get a painting of their passage from [Pollinations](https://pollinations.ai), a free and open source image service that needs no account (the image button on a card). The image is downloaded once and kept on the device.

- The text of the flashcard is sent to the service.
- Without a key the service allows one image every 45 seconds per IP address and stamps a small mark on the image.
- Covers painted by earlier versions of the app are deleted on the next launch.

The provider is isolated in `src/services/cover/coverService.ts`.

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
src/
  app/          Routes (Expo Router). Each file only re-exports a screen.
  screens/      Screen components
  components/   ui (primitives), audiobook, player, navigation
  hooks/        Reusable logic for screens
  services/     audio, youtube, import, cover, storage. No React in here.
  store/        Zustand stores: library, progress, player, settings, cover
  theme/        Design tokens and ThemeProvider
  types/        Shared types
  utils/        Pure helpers (chapter parser, time, URLs, waveform, whisper segments)
  constants/    Static data (genres)
modules/
  audio-window/ Local Expo module: decodes a window of audio to 16 kHz WAV
tests/          Unit tests
```

## Design

The visual identity follows the "Audio Books Mobile App UI" Figma community kit: near-black ink, coral accent, a high-contrast serif for titles (DM Serif Display) and DM Sans for text, floating dark pill bars. Colors were sampled from the kit's frames. Colors, type, spacing, radii and component sizes live in `src/theme` and are read through `useTheme()`. Components never hardcode a color.

Navigation is four tabs in a floating bar, with the mini player above it:

| Tab or screen | Content |
| --- | --- |
| Home | Greeting, genre chips, "Continue listening", one row per favourite genre |
| Search | Genres in a grid, or results from the library and YouTube. A pasted link offers to import it |
| Library | Books (with filters) and Flashcards in a two-column grid. A floating "+" opens Study flashcards, Add a flashcard (word or sentence, translation typed or automatic, photo chosen from the phone or generated) and Add a book. Tap a card to see its translation in the language chosen in Profile. The "…" menu of a card has Listen (the phone's voice reads the sentence, expo-speech, without the book player), Translate, Paint a photo and Delete |
| Profile | Theme, speed, skip intervals, genres, speech-to-text model, delete all data |
| Book | Player and details in one screen (Figma "Details"): cover on a record, waveform, transport bar. Everything else is in the "…" sheet |
| Read along | Figma "Text": the text of the chapter being played, the current line in white on black. The chapter title opens the chapter list. "…" holds search in text (tap a result to jump the audio and the page to it), the chapters, the text settings (typeface, size, line spacing, margins, alignment, page: Auto, White, Beige or Dark) and the book options. Long-press a line to select text with the phone's own selection (blue handles, Copy, Share), then save it as a flashcard |
| Onboarding | First launch genre picker (Figma "Onboarding"), also reachable from Profile |
| Player | Opened from the mini player or by starting a book: slides up full screen like Spotify's "Now playing". Close with the chevron, a swipe down (iOS) or back (Android) |
| Study | Quizlet-style flashcards: tap to flip, swipe right when you know a card, left when you are still learning it, undo, then a summary. Cards still being learned come first next time |

Each book screen opens once per book (`getId` on the stack screens), and the player, study, import and onboarding screens can only be open once (`dangerouslySingular`), so a double tap never stacks copies. Adding a YouTube book ignores taps while it loads and shows a spinner on its card.

Menus (chapters, book options, reader menu, Profile choices) are bottom sheets drawn by the screen with a React Native modal, not navigation routes, so a menu that leads to another swaps its content instead of stacking a second sheet.

Themes: White (default: white background with beige chips and cards), Dark, and System, which follows the phone's light or dark mode. Choose in Profile > Appearance. The color sets live in `src/theme/colors.ts` and share the same tokens, so every screen follows the theme. A few tokens keep their value in every theme: the reading pages (the reader has its own page color, "Auto" follows the theme), the vinyl record and the system selection blue. The waveform is decorative: its bars are seeded by the book id, not measured from the audio.

## Storage

AsyncStorage holds everything: one key per book, a small index for ordering, one key for listening progress, one for the last player session, and one for settings. Audio files and transcripts are stored on the file system. Books reference their audio by file name.
