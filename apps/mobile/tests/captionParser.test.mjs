// Run with: npm test (uses the Node test runner and its TypeScript type stripping).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  chunkSegments,
  findSegmentIndex,
  groupParagraphs,
  parseCaptions,
  transcriptToText,
} from '../src/utils/captionParser.ts';

test('parses json3 captions and skips line-break events', () => {
  const raw = JSON.stringify({
    events: [
      { tStartMs: 0, dDurationMs: 0, segs: [{ utf8: '\n' }] },
      { tStartMs: 1360, dDurationMs: 1680, segs: [{ utf8: 'We are' }, { utf8: ' no strangers' }] },
      { tStartMs: 4000, dDurationMs: 2000, segs: [{ utf8: 'to   love' }] },
      { tStartMs: 9000, dDurationMs: 500 },
    ],
  });
  assert.deepEqual(parseCaptions(raw), [
    { startSec: 1.36, durationSec: 1.68, text: 'We are no strangers' },
    { startSec: 4, durationSec: 2, text: 'to love' },
  ]);
});

test('parses timedtext format 3 (milliseconds, nested word tags)', () => {
  const raw =
    '<?xml version="1.0" encoding="utf-8" ?><timedtext format="3"><body>' +
    '<p t="1360" d="1680">[&#9834;&#9834;&#9834;]</p>' +
    '<p t="18640" d="3200"><s>You</s><s t="200"> know</s> the rules &amp; so do I</p>' +
    '<p t="22000" d="100"> </p>' +
    '</body></timedtext>';
  assert.deepEqual(parseCaptions(raw), [
    { startSec: 1.36, durationSec: 1.68, text: '[♪♪♪]' },
    { startSec: 18.64, durationSec: 3.2, text: 'You know the rules & so do I' },
  ]);
});

test('parses the legacy transcript format (seconds)', () => {
  const raw =
    '<?xml version="1.0" encoding="utf-8" ?><transcript>' +
    '<text start="1.36" dur="1.68">It&#39;s &quot;fine&quot;</text>' +
    '<text start="5" dur="2.5">line one\nline two</text>' +
    '</transcript>';
  assert.deepEqual(parseCaptions(raw), [
    { startSec: 1.36, durationSec: 1.68, text: 'It\'s "fine"' },
    { startSec: 5, durationSec: 2.5, text: 'line one line two' },
  ]);
});

test('returns nothing for an empty answer', () => {
  assert.deepEqual(parseCaptions(''), []);
  assert.deepEqual(parseCaptions('   \n'), []);
});

test('groups segments into paragraphs by time', () => {
  const segments = [
    { startSec: 0, durationSec: 2, text: 'a' },
    { startSec: 30, durationSec: 2, text: 'b' },
    { startSec: 60, durationSec: 2, text: 'c' },
    { startSec: 119, durationSec: 2, text: 'd' },
    { startSec: 125, durationSec: 2, text: 'e' },
  ];
  assert.deepEqual(groupParagraphs(segments), [
    { startSec: 0, text: 'a b' },
    { startSec: 60, text: 'c d' },
    { startSec: 125, text: 'e' },
  ]);
  assert.equal(transcriptToText(segments), 'a b\n\nc d\n\ne');
  assert.deepEqual(groupParagraphs([]), []);
});

test('chunks segments into index blocks', () => {
  const segments = [0, 5, 12, 21, 22, 41].map((startSec) => ({ startSec, durationSec: 1, text: String(startSec) }));
  assert.deepEqual(chunkSegments(segments, 20), [
    { startSec: 0, first: 0, last: 2 },
    { startSec: 21, first: 3, last: 4 },
    { startSec: 41, first: 5, last: 5 },
  ]);
  assert.deepEqual(chunkSegments([], 20), []);
});

test('finds the segment being spoken', () => {
  const segments = [1, 4, 9, 15].map((startSec) => ({ startSec, durationSec: 3, text: '' }));
  assert.equal(findSegmentIndex(segments, 0), -1);
  assert.equal(findSegmentIndex(segments, 1), 0);
  assert.equal(findSegmentIndex(segments, 8.9), 1);
  assert.equal(findSegmentIndex(segments, 9), 2);
  assert.equal(findSegmentIndex(segments, 500), 3);
  assert.equal(findSegmentIndex([], 10), -1);
});
