---
paths:
  - 'apps/mobile/tests/**'
---

# Testing

The test runner is Node's built-in `node:test` (`npm test` runs
`node --test "tests/*.test.mjs"`). Tests live in `tests/` at the repo root, not colocated
with source files. They import the TypeScript source directly
(`import { buildPassagePrompt } from '../src/utils/coverPrompt.ts'`); Node strips the types,
so the tested module must not import React Native, Expo or anything with native code.

## What actually gets tested here

Every test targets pure logic: caption and chapter parsing, Whisper segment merging, text
search, review scheduling, XP and streaks, cover prompts, text marks. No component rendering.

When you write new logic with non-trivial branches (parsing, merging, formatting, time
maths), put it in a pure module in `src/utils/` and test it in `tests/`. If the logic sits
in a service that needs the file system or native modules, extract the pure part first
(as `coverPrompt.ts` was extracted from `coverService.ts`).

Don't introduce a component-testing setup (Jest, `@testing-library/react-native`, snapshot
tests) as a side effect of an unrelated task. That is an infrastructure decision for the
user to make.

## Test structure

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatDuration } from '../src/utils/time.ts';

test('formatDuration shows hours and minutes for long books', () => {
  const result = formatDuration(5 * 3600 + 20 * 60);

  assert.equal(result, '5h 20m');
});
```

- The test name starts with the function under test, spelled as exported, and describes
  behaviour, not implementation.
- One `test` per behaviour. A loop over a table of inputs is fine for the same behaviour.

## Native and network code

Services that call native modules (expo-audio, whisper.rn, `modules/audio-window`,
expo-file-system) or the network (YouTube, Pollinations, translation) are not unit tested.
Keep them thin and move their decisions into pure helpers that are.
