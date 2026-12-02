---
name: commit-conventions
description: Commit and branch conventions for the booksbury project. Use for any commit message or branch name.
---

# Commit conventions — booksbury

## What the history actually looks like

This repo (GitHub, `moumnimohamed/booksbury`, no issue tracker integration) has no enforced
commit format. The history so far uses plain descriptive messages in English ("init
project", "Redesign app, add reader, flashcards and speech-to-text"). There is no
commitlint, no ticket scope.

## Going forward

Prefer the `type: description` form, short and in the present tense:

```
feat: generate book covers from the title
fix: keep the add-flashcard form visible with the keyboard open
refactor: switch components to arrow functions
chore: bump expo-router to 58.0.32
```

- Types: `feat`, `fix`, `refactor`, `chore`, `test`, `docs`, `perf`. Pick the one that best
  describes the change; don't force-fit an unrelated one.
- English, present tense, short.
- No auto-generated suffix beyond what this session's own attribution instructions require.
- Body (optional): explain why, not what, when the change isn't self-explanatory from the
  diff.

## Branches

The owner works directly on `master` unless they ask for a branch. When a branch is asked
for, use `<type>/<slug>` (`feat/book-covers`).

## Before committing

Only commit when explicitly asked. Run `npm run typecheck`, `npm run lint` and `npm test`
before committing, and don't bypass a failing pre-commit hook.
