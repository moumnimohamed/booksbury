---
name: coding-conventions
description: >
  General conventions for the booksbury React Native/Expo app: TypeScript/file/function
  naming, the Dunkey design system (tokens, base components), routes/screens/components layering, stores
  and services, icons. Single entry point before touching any .ts/.tsx file. Does not cover
  tests or commits (dedicated rule and skill).
---

# Coding conventions — booksbury

Single entry point for code conventions in this React Native + Expo app (audiobooks from
YouTube, a reader synced to the audio, flashcards). Consult this skill before creating or
modifying any `.ts`/`.tsx` file. For specialized domains, see §7 Cross-references.

**Distinction**: this skill DEFINES the rules. The `review-standards` skill VERIFIES them
during code reviews.

---

## 1. TypeScript

`type` vs `interface`, avoiding `any`: see `.claude/rules/type-definitions.md`. Arrow
functions, exports, handler naming: see `.claude/rules/code-conventions.md`.

---

## 2. File and folder naming

Full detail: `.claude/rules/file-naming.md`. Summary:

- The repo is an npm workspaces monorepo: the app is `apps/mobile`, the Chrome extension is
  `apps/extension`, and code used by both (the Appwrite schema) is `packages/shared`, imported
  as `@booksbury/shared`. Never copy shared code into an app, add it to `packages/shared`.
- `apps/mobile/src/app/`: expo-router routes only, re-exporting screens.
- `apps/mobile/src/screens/<Name>Screen.tsx`, `apps/mobile/src/screens/book/` for one book's screens and sheets.
- `apps/mobile/src/components/<feature>/<PascalCase>.tsx`, flat, no barrel files.
- `apps/mobile/src/components/ui/<PascalCase>.tsx`: the base components of the Dunkey design system.
- `apps/mobile/src/theme/tokens.ts`: the design tokens.
- Logic: `apps/mobile/src/hooks/`, `apps/mobile/src/store/` (Zustand), `apps/mobile/src/services/<area>/`, `apps/mobile/src/utils/` (pure),
  `apps/mobile/src/constants/`, `apps/mobile/src/types/`.
- Imports through the `@/` alias (`.claude/rules/import-aliases.md`).
- Tests: `apps/mobile/tests/<module>.test.mjs` with `node:test`.

---

## 3. The design system — Dunkey

Full detail: `DESIGN.md` (the design source of truth) and `.claude/rules/theme-tokens.md`.
Summary: there is no UI library and no Tailwind. Tokens are in `apps/mobile/src/theme/tokens.ts`
(one hue, hard yellow `sun400`, on neutrals; `space`, `radius`, `typography`). Screens are
built from the base components in `apps/mobile/src/components/ui/` (`Screen`, `ScreenHeader`, `Box`,
`Tap`, `Text`, `Button`, `IconButton`, `Icon`, `Chip`, `Tag`, `Card`, `Glass`,
`ProgressBar`, `SegmentedControl`, `TextField`, `Sheet`, `Menu`, `Switch`...), which take
tokens as props. What props do not cover goes in one module-level `StyleSheet.create`.
Colours as values come from `useTheme()`, mascot-dial sizes from `useAudience()`.

The mascot (`apps/mobile/src/components/mascot/Dunkey.tsx`) and the rewards (`apps/mobile/src/components/rewards/`,
`useRewards()`) are part of the system: one mood per moment, one yellow thing per area.
---

## 4. State and data

- App state lives in Zustand stores in `apps/mobile/src/store/` (`libraryStore`, `playerStore`,
  `flashcardStore`, `settingsStore`...). Persisted stores use `persist` with AsyncStorage
  and a version number plus `migrate`/`merge` when the shape changes.
- I/O goes through services in `apps/mobile/src/services/`: audio playback (`playerService`, expo-audio
  with lock-screen controls), YouTube metadata and captions, on-device speech-to-text
  (whisper.rn plus the `modules/audio-window` decoder), storage, covers (Pollinations),
  translation (google-translate-api-x).
- Screens and components call stores and hooks, not `fetch` directly.
- Async work shows a loading state (a `Spinner`, `ButtonSpinner`) and surfaces failures
  (a toast, or inline text next to a form field), never silently. Toasts come from
  `sonner-native`: `toast.success(...)` when something worked, `toast.info(...)` for a calm
  notice, `toast.error(...)` for a real failure, each with a short title and an optional
  `description`. They work from screens, stores and services. `ToastHost` styles them. A
  service wait (the image queue) is a calm neutral notice, not an error.

---

## 5. Icons

`lucide-react-native` with one default import per icon
(`import Play from 'lucide-react-native/icons/play'`), rendered through `<Icon as={Play} />`,
`<IconButton icon={Play} />` or the `icon` prop of `Button` (24px, 2.2px stroke, filled
only for play, pause and the streak flame). Lucide 1.x has no brand icons
(`Youtube` was removed, `MonitorPlay` stands in). iOS 26 native tab bar and header buttons
take SF Symbols names instead (`NativeTabs.Trigger.Icon sf="..."`,
`Stack.Toolbar.Button icon="..."`).

---

## 6. Naming inside a component

- Callbacks passed as props: `onXxx` (`onPress`, `onGenerateCover`). Internal handlers that
  are passed to them: `handleXxx` (`handleSave`).
- State names carry their subject, never the condition alone: see
  `.claude/rules/state-naming.md`.
- Conditional rendering via `&&`, no nested ternaries: see
  `.claude/rules/conditional-rendering.md`.
- What may live at module scope in a component file: see
  `.claude/rules/component-file-scope.md`.
- Comments: allowed for non-obvious WHY (platform quirks, ordering constraints, external
  service limits, privacy), not for restating WHAT — see `.claude/rules/no-comments.md`.

---

## 7. Cross-references

| Need                                             | Source                               |
| ------------------------------------------------- | ------------------------------------- |
| Design system, tokens, dark mode                  | `DESIGN.md`, `.claude/rules/theme-tokens.md` |
| Imports, `@/` alias, lucide imports               | `.claude/rules/import-aliases.md`     |
| Commit/branch conventions                         | skill `commit-conventions`            |
| Test structure and scope                          | `.claude/rules/testing.md`            |
| Responsive layout, safe areas, tab bar spacing    | `.claude/rules/responsive-layout.md`  |
| Review checklist                                  | skill `review-standards`              |
| Project overview, stack, services                 | `README.md`                           |
