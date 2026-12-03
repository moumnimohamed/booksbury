---
paths:
  - 'apps/mobile/src/**'
---

# File naming

## Routes

- `src/app/` holds expo-router routes only (`_layout.tsx`, `(tabs)/index.tsx`,
  `book/[id]/read.tsx`). A route file re-exports a screen from `src/screens/`
  (`export { ReaderScreen as default } from '@/screens/book/ReaderScreen'`) or sets up a
  layout. Route file names follow expo-router (lowercase, `[param]`, `(group)`).

## Screens

- `src/screens/<Name>Screen.tsx` for top-level screens, `src/screens/book/` for the screens
  and sheets of one book. One screen per file; pieces only that screen uses may stay in the
  same file when small.

## Components

- Components: `src/components/<group>/<PascalCase>.tsx`, flat, the file name matching the
  exported component (`audiobook/BookCard.tsx`, `ui/Button.tsx`). Groups:
  - `ui`: the base components of the Dunkey design system (`Box`, `Text`, `Tap`, `Button`,
    `IconButton`, `Icon`, `Chip`, `Tag`, `Card`, `Glass`, `ProgressBar`, `SegmentedControl`,
    `TextField`, `Sheet`, `Menu`, `Screen`, `ScreenHeader`, `Spinner`, `Divider`, `Switch`,
    `ToastHost`). They know nothing about books or flashcards.
  - `mascot` (Dunkey), `rewards` (streak, XP, level), `audiobook`, `flashcards`,
    `navigation`, `player`.
- No per-component folder and no barrel `index.ts`.
- Props types are declared inline in the `.tsx` file next to the component, not in a
  separate `.type.ts` file.

## Logic

- Hooks: `src/hooks/useXxx.ts`.
- Zustand stores: `src/store/<name>Store.ts`.
- Services (I/O: audio, storage, YouTube, transcripts, covers, translation):
  `src/services/<area>/<name>Service.ts` or a camelCase file in that folder.
- Pure helpers: camelCase in `src/utils/` (`captionParser.ts`, `coverPrompt.ts`).
- Design tokens: `src/theme/tokens.ts`.
- Constants that are not tokens: `src/constants/` (`layout.ts`, `glass.ts`, `categories.ts`).
- Shared types: `src/types/`.
- Native code: the local Expo module in `modules/audio-window/`.

## Tests

- `tests/<module>.test.mjs` at the repo root, named after the tested module
  (`tests/coverPrompt.test.mjs` for `src/utils/coverPrompt.ts`). See
  `.claude/rules/testing.md`.
