import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addRange,
  coveredSec,
  mergeSegments,
  nextWindow,
  toTranscriptSegments,
} from '../src/utils/whisperSegments.ts';

test('toTranscriptSegments converts 10 ms ticks and shifts by the window offset', () => {
  const result = toTranscriptSegments(
    [
      { t0: 0, t1: 250, text: ' Call me Ishmael. ' },
      { t0: 250, t1: 612, text: 'Some years ago,  never mind how long.' },
    ],
    600,
  );
  assert.deepEqual(result, [
    { startSec: 600, durationSec: 2.5, text: 'Call me Ishmael.' },
    { startSec: 602.5, durationSec: 3.62, text: 'Some years ago, never mind how long.' },
  ]);
});

test('toTranscriptSegments drops silence and music markers', () => {
  const result = toTranscriptSegments(
    [
      { t0: 0, t1: 100, text: '[BLANK_AUDIO]' },
      { t0: 100, t1: 200, text: '(music)' },
      { t0: 200, t1: 300, text: ' ♪ ' },
      { t0: 300, t1: 400, text: '   ' },
      { t0: 400, t1: 500, text: 'Hello.' },
    ],
    0,
  );
  assert.deepEqual(result, [{ startSec: 4, durationSec: 1, text: 'Hello.' }]);
});

test('mergeSegments keeps time order and ignores repeats', () => {
  const later = [{ startSec: 300, durationSec: 2, text: 'b' }];
  const earlier = [
    { startSec: 0, durationSec: 2, text: 'a' },
    { startSec: 300, durationSec: 2, text: 'b' },
  ];
  assert.deepEqual(
    mergeSegments(later, earlier).map((segment) => segment.text),
    ['a', 'b'],
  );
});

test('addRange merges overlapping and touching ranges', () => {
  let ranges = addRange([], [300, 600]);
  ranges = addRange(ranges, [0, 300]);
  ranges = addRange(ranges, [900, 1200]);
  assert.deepEqual(ranges, [
    [0, 600],
    [900, 1200],
  ]);
  assert.equal(coveredSec(ranges), 900);
});

test('nextWindow starts where the listener is, then wraps to the beginning', () => {
  const total = 1500;
  assert.deepEqual(nextWindow([], 700, total, 300), { startSec: 700, durationSec: 300 });
  // The gap after 1200 is filled first, then the one before 900.
  const ranges = [
    [0, 600],
    [700, 1200],
  ];
  assert.deepEqual(nextWindow(ranges, 800, total, 300), { startSec: 1200, durationSec: 300 });
  assert.deepEqual(nextWindow([...ranges, [1200, 1500]], 800, total, 300), { startSec: 600, durationSec: 100 });
  assert.equal(nextWindow([[0, 1500]], 0, total, 300), null);
});

test('nextWindow stops short of the next covered range and the end', () => {
  assert.deepEqual(nextWindow([[400, 800]], 100, 1000, 600), { startSec: 100, durationSec: 300 });
  assert.deepEqual(nextWindow([[0, 800]], 100, 1000, 600), { startSec: 800, durationSec: 200 });
  assert.equal(nextWindow([], 0, 0, 300), null);
});
