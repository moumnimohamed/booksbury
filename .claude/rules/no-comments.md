---
paths:
  - 'apps/mobile/src/**'
---

# Comments

## Default to no comments, but keep the non-obvious WHY

Booksbury keeps comments where they carry knowledge that is not derivable from the code
itself, for example:

- A platform or library quirk (expo-blur cannot blur live content on Android without a
  `BlurTargetView`, so `Glass` uses a stronger fill there; the lucide root import bundles
  every icon).
- An ordering or lifecycle constraint (the native audio session must be configured before
  the first play).
- An external-service constraint (Pollinations allows one image every 45 seconds without a
  key; the translation endpoint is unofficial and may be rate limited).
- What is sent to a third-party service, for privacy.

Write that kind of comment when you add code with the same property. Do not write a comment
that only restates what the next line does: naming and structure should carry that instead.

```tsx
❌ // Set the cover
   await setCover(id, cover);

✅ // The book may have been deleted while its cover was being painted.
   if (!get().books[id]) coverService.discard(cover);
```

A short doc comment on an exported component, hook or service is fine when it says what the
piece is for or a behaviour the name cannot carry (a gesture, a fallback). Drop it when it
only repeats the name.

## Lint/compiler directives are not prose

`eslint-disable*`, `@ts-expect-error`, `@ts-ignore` and similar directives are always fine.

## Commented-out code is deleted, not kept

If it is worth keeping, it is worth a git branch or an issue, not a dead block in the file.
