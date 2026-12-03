import assert from 'node:assert/strict';
import { test } from 'node:test';

import { blockText, chapterBounds, linesInSelection, segmentRange } from '../src/utils/chapterText.ts';

const chapter = (index, startSec, durationSec = 0) => ({ id: `c${index}`, index, title: `Chapter ${index + 1}`, startSec, durationSec });
const line = (startSec) => ({ startSec, durationSec: 4, text: `at ${startSec}` });

test('chapterBounds ends a chapter where the next one starts, the last one at the end of the book', () => {
  const chapters = [chapter(0, 0), chapter(1, 300), chapter(2, 900)];
  assert.deepEqual(chapterBounds(chapters, 0, 1200), { startSec: 0, endSec: 300 });
  assert.deepEqual(chapterBounds(chapters, 1, 1200), { startSec: 300, endSec: 900 });
  assert.deepEqual(chapterBounds(chapters, 2, 1200), { startSec: 900, endSec: 1200 });
});

test('chapterBounds treats a book without chapters as one chapter', () => {
  assert.deepEqual(chapterBounds([], 0, 500), { startSec: 0, endSec: 500 });
});

test('segmentRange picks the lines of a chapter, tolerating a line that starts a moment early', () => {
  const segments = [line(0), line(150), line(299.5), line(310), line(600), line(899.8), line(905)];
  // 299.5 starts half a second before chapter 2, so it belongs to chapter 2.
  assert.deepEqual(segmentRange(segments, { startSec: 0, endSec: 300 }), { first: 0, last: 1 });
  assert.deepEqual(segmentRange(segments, { startSec: 300, endSec: 900 }), { first: 2, last: 4 });
  assert.deepEqual(segmentRange(segments, { startSec: 900, endSec: 1200 }), { first: 5, last: 6 });
});

test('segmentRange returns null for a chapter without text yet', () => {
  const segments = [line(0), line(10)];
  assert.equal(segmentRange(segments, { startSec: 300, endSec: 600 }), null);
  assert.equal(segmentRange([], { startSec: 0, endSec: 600 }), null);
});

test('segmentRange takes everything after the start when the end is unknown', () => {
  const segments = [line(0), line(100), line(200)];
  assert.deepEqual(segmentRange(segments, { startSec: 100, endSec: 0 }), { first: 1, last: 2 });
});

test('blockText joins lines with spaces and records where each starts', () => {
  const segments = [line(0), { startSec: 4, durationSec: 4, text: 'Call me' }, { startSec: 8, durationSec: 4, text: 'Ishmael.' }];
  assert.deepEqual(blockText(segments, 1, 2), { text: 'Call me Ishmael.', starts: [0, 8] });
});

test('linesInSelection maps a character range to the lines it touches', () => {
  const starts = [0, 8, 17];
  assert.deepEqual(linesInSelection(starts, 10, { start: 2, end: 5 }), { from: 10, to: 10 });
  assert.deepEqual(linesInSelection(starts, 10, { start: 3, end: 12 }), { from: 10, to: 11 });
  // Ending right after a line does not pull in the next one.
  assert.deepEqual(linesInSelection(starts, 10, { start: 8, end: 17 }), { from: 11, to: 11 });
  assert.deepEqual(linesInSelection(starts, 10, { start: 20, end: 18 }), { from: 12, to: 12 });
  assert.equal(linesInSelection(starts, 10, { start: 4, end: 4 }), null);
});
