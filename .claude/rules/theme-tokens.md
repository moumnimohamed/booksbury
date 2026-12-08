---
paths:
  - 'apps/mobile/src/**/*.tsx'
---

# Theme tokens

## The Dunkey design system

- `DESIGN.md` at the repo root is the design source of truth: one hue (hard yellow
  `sun400`) on neutrals, glass only for floating layers, Nunito, the mascot dial.
  Read it before designing or restyling anything.
- There is no UI library and no Tailwind. Styles are React Native `StyleSheet` objects and
  the token props of the base components.
- Tokens live in `src/theme/tokens.ts`: `lightColors` / `darkColors` (`surface0`,
  `surface100`, `surface200`, `line`, `lineStrong`, `ink`, `inkMuted`, `inkSubtle`,
  `sun100`..`sun400`, `onSun`, `sunText`, `accentStrong`, `success`, `danger`, the
  `glass*` fills, `scrim`), `space` (steps 0 to 7), `radius` (`sm`, `md`, `lg`, `xl`,
  `pill`), `typography` (`display`, `cardTerm`, `title`, `headline`, `reading`, `body`,
  `label`, `caption`), `sizes`, `fonts`.
- A new colour, size or type style goes in `tokens.ts` (both themes) and `DESIGN.md` first.
  Never write a hex colour, a font family or a font size at the call site.

## Using tokens

Build screens from the base components in `src/components/ui/`, which take tokens as props:

```tsx
✅ <Card gap={3}>
     <Text variant="headline">Continue listening</Text>
     <Text color="inkMuted">3 chapters left</Text>
     <Button variant="primary" label="Start review" onPress={handleStart} />
   </Card>

❌ <View style={{ backgroundColor: '#fff', borderRadius: 24, padding: 16 }}>
     <Text style={{ fontSize: 18, fontWeight: '700' }}>Continue listening</Text>
   </View>
```

- `Box` / `Tap` take `row`, `flex`, `gap`, `p`, `px`, `py`, `bg`, `radius`, `border`,
  `shadow`, `align`, `justify`, `center`. `Text` takes `variant` and `color`.
- What props do not cover goes in a module-level `StyleSheet.create({...})` using `space`
  and `radius` from the tokens, passed through `style`.
- A colour needed as a value (an SVG fill, an animated style, a native prop) comes from
  `const { colors } = useTheme()` (`src/hooks/useTheme.ts`), never from `lightColors`
  directly, so dark theme works.
- Sizes that follow the mascot dial (touch targets, Dunkey's size) come from
  `useAudience()`.

## The colour rules (DESIGN.md)

- Yellow is 10%: one yellow element per area. Text and icons on yellow use `onSun`. Yellow
  is never the colour of text or an icon on a light surface, use `sunText` for emphasis.
- Listening progress is `ink`. Yellow progress is only for rewards (XP).
- `success` and `danger` are functional only (a switch, a delete, a real error).
- Glass (`Glass`) is only for floating layers: tab bar, player, selection bar, menus,
  toasts. Card content never sits on glass.
- Borders (`border` prop, 1px `line`) before shadows. No gradients, except the drawn covers of
  books without a picture (`coverGradients` in tokens.ts, DESIGN.md "Drawn covers").

## Shadows

- Only the two token shadows: `shadow="card"` and `shadow="glass"` (or
  `boxShadow: shadows.card` from `useTheme()`). No hand-written
  `shadowColor`/`shadowOffset`/`elevation` object.

## Dark mode

- `useTheme()` returns the theme chosen in Profile (Light, Dark or Auto). Branch on its
  `isDark` only when a token cannot express the difference.
- Fixed colours that must not follow the theme are also in `tokens.ts`: `readerPages`
  (the reader's page colours). Dunkey is a set of sprite sheet pictures, one per mood (`assets/mascot/moods/`), not token colours.
