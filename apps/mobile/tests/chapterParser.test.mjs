// Run with: npm test (uses the Node test runner and its TypeScript type stripping).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  applyDuration,
  findChapterIndex,
  parseChapters,
} from '../src/utils/chapterParser.ts';
import { formatClock, formatDuration, parseIsoDuration } from '../src/utils/time.ts';
import { extractVideoId } from '../src/utils/youtubeUrl.ts';

const summary = (chapters) => chapters.map((c) => [c.startSec, c.endSec, c.title]);

test('parses the canonical YouTube format', () => {
  const description = [
    'A great book.',
    '',
    '00:00 Introduction',
    '05:32 Chapter 1 - The Beginning',
    '18:45 Chapter 2 - The Journey',
    '32:10 Chapter 3 - Conclusion',
  ].join('\n');
  const chapters = parseChapters(description, 2400);
  assert.deepEqual(summary(chapters), [
    [0, 332, 'Introduction'],
    [332, 1125, 'Chapter 1 - The Beginning'],
    [1125, 1930, 'Chapter 2 - The Journey'],
    [1930, 2400, 'Chapter 3 - Conclusion'],
  ]);
  assert.deepEqual(
    chapters.map((c) => [c.index, c.durationSec]),
    [[0, 332], [1, 793], [2, 805], [3, 470]],
  );
});

test('handles hours, brackets, bullets, numbering and trailing timestamps', () => {
  const description = [
    '[0:00] Opening',
    '(12:05) Part One',
    '• 45:10 – Part Two',
    '4. 1:02:03 | Part Three',
    'Part Four ........ 1:30:00',
    'Part Five - 02:10:15',
  ].join('\r\n');
  assert.deepEqual(summary(parseChapters(description, 9000)), [
    [0, 725, 'Opening'],
    [725, 2710, 'Part One'],
    [2710, 3723, 'Part Two'],
    [3723, 5400, 'Part Three'],
    [5400, 7815, 'Part Four'],
    [7815, 9000, 'Part Five'],
  ]);
});

test('uses the first value of a time range and keeps text on both sides', () => {
  const description = ['00:00 - 04:00 Prologue', 'Chapter 1 (04:00) The Call', '09:30'].join('\n');
  assert.deepEqual(summary(parseChapters(description, 900)), [
    [0, 240, 'Prologue'],
    [240, 570, 'Chapter 1 The Call'],
    [570, 900, 'Chapter 3'],
  ]);
});

test('adds an introduction when the list does not start at zero', () => {
  const chapters = parseChapters('2:00 One\n4:00 Two', 600);
  assert.deepEqual(summary(chapters), [
    [0, 120, 'Introduction'],
    [120, 240, 'One'],
    [240, 600, 'Two'],
  ]);
});

test('ignores out of order and out of range timestamps', () => {
  const description = ['0:00 A', '5:00 B', '3:00 see also', '10:00 C', '59:00 beyond'].join('\n');
  assert.deepEqual(summary(parseChapters(description, 900)), [
    [0, 300, 'A'],
    [300, 600, 'B'],
    [600, 900, 'C'],
  ]);
});

test('falls back to a single chapter', () => {
  assert.deepEqual(summary(parseChapters('No timestamps here. Call 555:1234.', 1234)), [
    [0, 1234, 'Full audiobook'],
  ]);
  assert.deepEqual(summary(parseChapters('Only one 12:00 mention', 3600)), [
    [0, 3600, 'Full audiobook'],
  ]);
  assert.deepEqual(summary(parseChapters('', 0)), [[0, 0, 'Full audiobook']]);
});

test('does not read clock-like numbers inside longer digit runs', () => {
  assert.equal(parseChapters('ISBN 12:34:56:78\nRatio 1234:56', 600).length, 1);
});

test('applyDuration fills the last chapter once the duration is known', () => {
  const unknown = parseChapters('0:00 A\n5:00 B', 0);
  assert.deepEqual(summary(unknown), [[0, 300, 'A'], [300, 300, 'B']]);
  assert.deepEqual(summary(applyDuration(unknown, 800)), [[0, 300, 'A'], [300, 800, 'B']]);
  assert.deepEqual(summary(applyDuration(unknown, 200)), [[0, 200, 'A']]);
});

test('findChapterIndex locates the chapter for a position', () => {
  const chapters = parseChapters('0:00 A\n5:00 B\n10:00 C', 900);
  assert.equal(findChapterIndex(chapters, 0), 0);
  assert.equal(findChapterIndex(chapters, 299.9), 0);
  assert.equal(findChapterIndex(chapters, 300), 1);
  assert.equal(findChapterIndex(chapters, 5000), 2);
});

test('extractVideoId supports the common URL shapes', () => {
  const id = 'dQw4w9WgXcQ';
  for (const url of [
    id,
    `https://www.youtube.com/watch?v=${id}`,
    `https://youtube.com/watch?feature=share&v=${id}&t=42s`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?si=abc`,
    `youtu.be/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/live/${id}?feature=share`,
  ]) {
    assert.equal(extractVideoId(url), id, url);
  }
  for (const url of ['', 'hello', 'https://vimeo.com/123', 'https://www.youtube.com/watch?v=short']) {
    assert.equal(extractVideoId(url), null, url);
  }
});

test('time helpers', () => {
  assert.equal(formatClock(75), '1:15');
  assert.equal(formatClock(3930), '1:05:30');
  assert.equal(formatDuration(54000), '15h');
  assert.equal(formatDuration(19200), '5h 20m');
  assert.equal(formatDuration(2700), '45m');
  assert.equal(parseIsoDuration('PT1H5M30S'), 3930);
  assert.equal(parseIsoDuration('PT45S'), 45);
  assert.equal(parseIsoDuration('P1DT2H'), 93600);
});
