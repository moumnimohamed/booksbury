---
paths:
  - 'apps/mobile/src/components/**'
  - 'apps/mobile/src/screens/**'
  - 'apps/mobile/src/app/**'
---

# Component file scope

## What can live outside the component function

- `UPPER_SNAKE_CASE` constants local to the file (`const SECTIONS = [...]`,
  `const BACKDROP_BLUR = 24`).
- Types (`type BookCardProps = {...}`).
- One `const styles = StyleSheet.create({...})` object for what the token props of
  `Box`/`Text` do not cover. It holds layout only and reads `space`/`radius` from
  `src/theme/tokens.ts`. Colours are added at render time from `useTheme()`, because they
  change with the theme.
- Module-scope singletons created once at import time (the `playerService` instance in
  `src/services/audio/playerService.ts`, a Zustand store created with `create(...)`).

Everything else (a helper function that computes something from props or state) goes inside
the component, or is extracted:

- Pure logic (formatting, parsing, matching) → a camelCase module in `src/utils/`
  (`bookFormat.ts`, `time.ts`), where it can be tested.
- Logic with hooks → a hook in `src/hooks/` (`useGenerateCover.ts`).
- A short helper used by one component and depending on its props/state → inside the
  component.

## Framework-imposed exceptions

Not violations, do not flag them:

- Zustand `create(...)` stores and selectors exported from `src/store/`.
- Animated values or gestures created with Reanimated/Gesture Handler factories at module
  scope when the library requires it.
- `React.memo(...)` or `forwardRef(...)` wrapping at module scope.
