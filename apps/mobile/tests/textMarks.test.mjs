import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cutRuns, markRanges } from '../src/utils/textMarks.ts';

test('markRanges finds a phrase as whole words only', () => {
  assert.deepEqual(markRanges('a cat in a category', ['cat']), [{ start: 2, end: 5 }]);
});

test('markRanges finds every occurrence, in reading order', () => {
  assert.deepEqual(markRanges('sea and sky and sea', ['sky', 'sea']), [
    { start: 0, end: 3 },
    { start: 8, end: 11 },
    { start: 16, end: 19 },
  ]);
});

test('markRanges merges phrases that overlap', () => {
  assert.deepEqual(markRanges('call me Ishmael today', ['call me Ishmael', 'me Ishmael today']), [{ start: 0, end: 21 }]);
});

test('markRanges ignores empty phrases and phrases that are absent', () => {
  assert.deepEqual(markRanges('call me Ishmael', ['', 'whale']), []);
});

test('markRanges accepts punctuation around a phrase', () => {
  assert.deepEqual(markRanges('"Whale!" he said.', ['Whale']), [{ start: 1, end: 6 }]);
});

test('cutRuns splits a stretch of text into plain and marked pieces', () => {
  const text = 'call me Ishmael today';
  assert.deepEqual(cutRuns(text, 0, text.length, [{ start: 8, end: 15 }]), [
    { text: 'call me ', isMarked: false },
    { text: 'Ishmael', isMarked: true },
    { text: ' today', isMarked: false },
  ]);
});

test('cutRuns keeps only the part of a mark inside the stretch', () => {
  const text = 'call me Ishmael today';
  assert.deepEqual(cutRuns(text, 5, 12, [{ start: 8, end: 15 }]), [
    { text: 'me ', isMarked: false },
    { text: 'Ishm', isMarked: true },
  ]);
});

test('cutRuns returns the stretch as one plain piece without marks', () => {
  assert.deepEqual(cutRuns('call me', 0, 7, []), [{ text: 'call me', isMarked: false }]);
});
