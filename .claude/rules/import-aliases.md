---
paths:
  - 'apps/mobile/src/**'
---

# Imports

## The `@/` alias

- `tsconfig.json` maps `@/*` to `./src/*`. Import anything under `src/` through it:
  `import { Cover } from '@/components/audiobook/Cover'`,
  `import { useLibraryStore } from '@/store/libraryStore'`.
- Relative imports only for a sibling in the same folder (`import { Cover } from './Cover'`,
  `import { useGoBack } from './useGoBack'`). Never climb with `../..`.
- `whisper.rn` resolves through a `paths` entry in `tsconfig.json` (`whisper.rn/index`); keep
  importing it that way.

## Icons

- One default import per lucide icon, never the package root (the root import bundles every
  icon and adds about 2.5 MB):
  `import Play from 'lucide-react-native/icons/play'`.

## Order

- ESLint (`expo lint`) checks the import order: packages first, then `@/` imports, then
  relative ones, each group separated by a blank line.
