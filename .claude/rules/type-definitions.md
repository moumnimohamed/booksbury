---
paths:
  - 'apps/mobile/src/**/*.ts'
  - 'apps/mobile/src/**/*.tsx'
---

# Type definitions

## type vs interface

- Either `type` or `interface` is fine for component props. The codebase mostly uses
  `type` (`type BookCardProps = { ... }`); match the style already used in the file you are
  editing.
- Use `type` for unions, tuples, and anything built with `&`/`|`. `interface` cannot express
  those.
- Declare props inline in the component's `.tsx` file (see `.claude/rules/file-naming.md`),
  not in a separate `.type.ts` file. Shared domain types (`Audiobook`, `Flashcard`,
  `Transcript`) live in `src/types/`.

## Avoid `any` where a real type is available

- Type new function signatures properly. Use `unknown` and narrow it (as the
  `catch (error)` blocks do with `error instanceof Error`) instead of `any`.
- For a library type that does not fit, prefer a narrow cast with a comment explaining why
  over `any`.
- React Native 0.88 types are strict: style types are read-only (build style objects with
  spreads or arrays, never by assigning properties), and `View`, `Pressable`, `TextInput`,
  `ScrollView` are component values, so a ref is `useRef<ComponentRef<typeof ScrollView>>(null)`.
