---
paths:
  - 'apps/mobile/src/**/*.tsx'
---

# Conditional rendering

## Logical AND is the default

- A JSX child rendered under a condition uses `&&`. A ternary whose other branch is `null`
  is always wrong.

```tsx
❌ {isBuffering ? <Spinner /> : null}
✅ {isBuffering && <Spinner />}
```

- Ternary is allowed only when both branches render something real.

```tsx
✅ {isPlaying ? <Icon as={Pause} /> : <Icon as={Play} />}
```

- Guard the operand: `&&` on a number renders `0`, and on an empty string crashes React
  Native ("Text strings must be rendered within a <Text> component"). Compare explicitly:
  `cards.length > 0 && ...`, `!!error && ...`, never `cards.length && ...` or `error && ...`
  when `error` is a string.
- This applies to JSX children. A prop that expects a node or `null` (`ListHeaderComponent`,
  `ListEmptyComponent`) keeps `cond ? <X /> : undefined`, because `false` is not a valid
  value there.

## Nested ternaries are forbidden

- Including the else-if chain form `a ? x : b ? y : z`.
- Replace with early returns, a lookup object, or a named helper function.

## Whole-component null

- When the entire return can be nothing, use a guard clause immediately before the return.

```tsx
❌ return isLoading ? null : <Panel />
✅ if (isLoading) return null
   return <Panel />
```
