---
name: review-standards
description: React Native/Expo code review standards for booksbury. Checklist, blocking rules and report format. Single source for the code-reviewer agent.
---

# Code review standards — booksbury

## Check axes

### 1. Design system

The screen follows `DESIGN.md`. It is built from the base components of
`apps/mobile/src/components/ui/` and the tokens of `apps/mobile/src/theme/tokens.ts`: no hex colour, font family
or raw font size at the call site, no hand-written shadow, no new parallel styling system
(no UI library, no Tailwind). Yellow is rare (one yellow action in view), text on yellow
is `onSun`, listening progress is ink, `danger` and `success` are functional only, glass
is only for floating layers. Both themes and Kids mode (`useAudience`) are respected.
Reference: `.claude/rules/theme-tokens.md`.

### 2. TypeScript typing

No new `any`. `type` or `interface` both acceptable for props, matching the file's existing
style. Reference: `.claude/rules/type-definitions.md`.

### 3. Data, services and third parties

Screens and components go through stores (`apps/mobile/src/store/`), hooks and services
(`apps/mobile/src/services/`), not raw `fetch`. Anything sent to a third party (Pollinations, the
translation endpoint, YouTube) is a deliberate choice, documented in the service and the
README. Persisted stores bump their version and migrate when their shape changes.

### 4. Loading and error state handling

A screen/component that triggers async work (YouTube, downloads, transcription, image
generation, translation) shows a visible loading indicator and surfaces failures to the
user (inline error text, a toast, or an alert), rather than failing silently.

### 5. Accessibility

Interactive elements (`Pressable`, `Tap`, `IconButton`) have an
`accessibilityLabel` when they carry no visible text, and an appropriate
`accessibilityRole`/`accessibilityState`. Status is not conveyed by color alone. Touch
targets are roughly 44×44 pt or have `hitSlop`. Checks are manual (no automated a11y
tooling). Reference: agent `a11y-auditor`.

### 6. React / React Native patterns

Components have a single responsibility and are arrow functions with named exports
(`.claude/rules/code-conventions.md`). State names carry their subject
(`.claude/rules/state-naming.md`). Conditional rendering via `&&`, no nested ternaries
(`.claude/rules/conditional-rendering.md`). Only constants, types, `StyleSheet` objects and
singletons live outside the component function
(`.claude/rules/component-file-scope.md`). List `keyExtractor`/`key` values are stable and
unique, not an array index for a mutable list. Expensive Zustand selectors return stable
values (or use `useShallow`).

### 7. Comments

Comments carrying non-obvious WHY (platform quirks, lifecycle constraints, external service
limits, privacy) are welcome. A comment that just restates the next line should be removed
in favour of a clearer name. Reference: `.claude/rules/no-comments.md`.

### 8. Security and privacy

No token, API key or credential hard-coded in the code. User text sent to an external
service is limited to what the feature needs. No unsanitized HTML rendering.

### 9. Testing

A change that adds non-trivial pure logic (parsing, merging, search, time maths) comes with
a `node:test` file in `apps/mobile/tests/`, matching the existing files' shape. No new
component-testing dependency introduced as a side effect of an unrelated change.
Reference: `.claude/rules/testing.md`.

### 10. Bundle and native code

lucide icons imported one by one (never the package root). A new native dependency is
called out, since it needs a new development build (Expo Go cannot load it).

## Blocking rules

These points must be fixed before merge:

- Sensitive data (token, API key) hard-coded in source.
- A hex colour, font family or raw font size in a screen or app component instead of a
  token (`rgba(0, 0, 0, x)` overlays on pictures excepted).
- A second yellow primary action competing in the same area, or yellow text/icons on a
  light surface.
- A UI library or Tailwind added back.
- The lucide package root imported (`from 'lucide-react-native'` for an icon component).
- Nested ternary, including the else-if chain form `a ? x : b ? y : z`.
- State name without its subject (`isOpen`, `value`, `error`).
- A helper function or mutable `let` at module scope in a component file that isn't a
  constant, type, `StyleSheet`, or singleton.
- A missing `accessibilityLabel` on an icon-only control.

## Report format

```
## Review: {file or scope}

### Positive points
- ...

### Suggested improvements
- {file}:{line}: description
  Suggestion: ...

### Blocking issues
- {file}:{line}: critical description

### Verdict
- Approved
- Approved with remarks
- Changes required
```

Do not include a numeric score. The verdict is enough to guide the merge decision.
