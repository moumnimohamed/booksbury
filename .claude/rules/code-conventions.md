---
paths:
  - 'apps/mobile/src/**/*.ts'
  - 'apps/mobile/src/**/*.tsx'
---

# Function style

## Arrow functions

- Arrow functions for components, handlers, hooks, store actions and service helpers:
  `export const BookCard = ({ title }: BookCardProps) => { ... }`,
  `export const useBookPlayer = (book) => { ... }`.
- A plain `function` declaration is acceptable only under a documented third-party
  constraint (rare in this codebase).
- Exception: a component wrapped in `memo(...)` or `forwardRef(...)` keeps a named function
  expression (`memo(function Block(props) { ... })`), so React DevTools and the
  `react/display-name` lint rule see its name.
- Generic arrow functions in `.tsx` files need a trailing comma so they are not read as JSX:
  `const pick = <T,>(items: T[]) => ...`.

## Exports

- Screens and components: named exports matching the file name
  (`export const HomeScreen = () => {}` in `src/screens/HomeScreen.tsx`).
- `export default` only where a framework requires it: expo-router route files in
  `src/app/` (`export default TabsLayout`, or a re-export such as
  `export { HomeScreen as default } from '@/screens/HomeScreen'`). Do not generalize
  `export default` to components.

## Naming inside a component

- Callbacks received as props: `onXxx` (`onPress`, `onGenerateCover`).
- Handlers defined inside the component and passed to an `onXxx` prop: `handleXxx`
  (`handleSave`, `handlePickPhoto`).

## Environment variables

- Booksbury has no secrets today (Pollinations and the translation endpoint need no key).
  If one is ever needed, read it once via `process.env.EXPO_PUBLIC_X ?? ''` and export a
  named constant near the top of the service that uses it. Do not inline `process.env.X`
  at each call site, and never commit a key.
