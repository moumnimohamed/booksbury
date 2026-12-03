---
paths:
  - 'apps/mobile/src/**/*.tsx'
---

# Responsive layout

## No breakpoint system

- This is a phone app. Do not design around breakpoints.
- Spacing and radii are tokens (`space`, `radius` in `src/theme/tokens.ts`). Sizes that are
  not tokens but that code needs as numbers (layout maths, gestures) live in
  `src/constants/layout.ts` (`tabBarHeight`, `bookCardWidth`, `coverAspectRatio`). Add new
  ones there instead of scattering literals.
- Anything tappable is at least `useAudience().touch` tall (48px, 56px in Kids mode), or
  has a `hitSlop` that reaches it. `Button` and `IconButton` already do this.
- Read the screen size with `useWindowDimensions()` inside the component when a value must
  follow rotation or split screen (the Search grid width, for example). Do not call
  `Dimensions.get` at module scope.

## Safe areas and bars

- Every screen starts with `Screen` (`src/components/ui/Screen.tsx`), which applies the safe
  areas, and takes its header as `header={<ScreenHeader ... />}`. Use
  `useSafeAreaInsets` for anything else, never hardcoded top/bottom padding.
- Space under the floating tab bar and mini player comes from `useBottomSpace()` and
  `useFloatingBottom()` in `src/hooks/useBottomSpace.ts`. They also handle the iOS 26
  Liquid Glass tab bar (`usesLiquidGlass` in `src/constants/glass.ts`), where the system
  insets scroll views itself.

## Don't hardcode device-specific pixel values

- A layout tuned to one device (`marginTop: 44`) breaks on others. Use the `space` tokens,
  `layout.ts` constants, aspect ratios, or `useWindowDimensions()` instead.
