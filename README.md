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
| `npm test` | Unit tests for the chapter parser, URL parser and time helpers |
| `npm run web` | Browser preview, useful for layout work |

## How a book is made

1. Paste a YouTube link in the Import screen (plus icon in the header).
2. The link is validated and the video id extracted.
3. Metadata is fetched (see "YouTube access" below).
4. Timestamps in the description become chapters. Without timestamps the book is a single chapter.
5. The book is saved on the device and opens on its Audio tab.
6. Attach the audio, then listen.

## Audio sources and the YouTube limitation

YouTube metadata and YouTube audio are different things. Booksbury reads metadata through documented endpoints, but it does not extract or download audio from YouTube. Doing so breaks YouTube's terms of service and depends on undocumented endpoints that change without notice.

Each book therefore plays from a source that you attach and have the right to use:

- an audio file from the device (it is copied into the app's documents folder), or
- a direct link to an audio file.

YouTube links are rejected as audio sources. The audio layer (`src/services/audio`) knows nothing about YouTube, so another licensed provider can be added there without touching the import code.

## YouTube access

| Mode | Endpoint | What you get |
| --- | --- | --- |
| No API key | oEmbed | Title, channel, thumbnail. Paste the description to detect chapters. Duration is read from the audio once it is attached. |
| With a YouTube Data API v3 key | `videos`, `search` | Full description, duration, publication date, automatic chapters, plus Explore and YouTube search. |

The key is entered in Settings and stored on the device only. A search costs about 101 quota units, so the default daily quota covers roughly 100 searches. Results are cached for the session.

## Playback

Playback uses `expo-audio`, which ships with the Expo SDK.

- Audio keeps playing when the app is minimized, when the screen is locked and when another app is opened (foreground media service on Android, audio background mode on iOS).
- Lock screen and notification controls offer play, pause, a scrubber, and skip back and forward. The current chapter is shown as the title.
- In the app: previous and next chapter, skip back and forward, seeking, and speeds from 0.75x to 2x.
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

## Project structure

```text
src/
  app/          Routes (Expo Router). Each file only re-exports a screen.
  screens/      Screen components
  components/   ui (primitives), audiobook, player, navigation
  hooks/        Reusable logic for screens
  services/     audio, youtube, import, storage. No React in here.
  store/        Zustand stores: library, progress, player, settings
  theme/        Design tokens and ThemeProvider
  types/        Shared types
  utils/        Pure helpers (chapter parser, time, URLs)
  constants/    Static data
tests/          Unit tests
```

## Design

The Figma file is the source of truth for the visual identity. It defines three screens (Home, Explore, Book info) and a style guide. Colors, type, spacing, radii and component sizes live in `src/theme` and are read through `useTheme()`. Components never hardcode a color.

Screens the Figma file does not include (player, mini player, import, search, library, settings) are composed from the same tokens and components.

Two notes on fidelity:

- The style guide names "Kantumruy" for body text. That font has Khmer glyphs only, so Figma itself draws the Latin text of the screens with Noto Sans. The app uses Noto Sans to match what the screens show.
- Figma only defines a light appearance. `src/theme/themes.ts` is ready for a second color set.

## Storage

AsyncStorage holds everything: one key per book, a small index for ordering, one key for listening progress, one for the last player session, and one for settings. Audio files are stored on the file system and referenced by file name.
