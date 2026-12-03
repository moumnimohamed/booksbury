import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fold, searchSegments, snippet } from '../src/utils/textSearch.ts';

const line = (startSec, text) => ({ startSec, durationSec: 3, text });

test('fold ignores case and accents', () => {
  assert.equal(fold('École Été'), 'ecole ete');
});

test('searchSegments finds lines in reading order, ignoring case and accents', () => {
  const segments = [line(0, 'Call me Ishmael.'), line(3, 'The whale was white.'), line(6, 'A WHALE again, à la mer.')];
  assert.deepEqual(searchSegments(segments, 'whale'), [1, 2]);
  assert.deepEqual(searchSegments(segments, 'A LA MER'), [2]);
  assert.deepEqual(searchSegments(segments, 'shark'), []);
});

test('searchSegments needs two letters and respects the limit', () => {
  const segments = [line(0, 'aa'), line(1, 'aa'), line(2, 'aa')];
  assert.deepEqual(searchSegments(segments, 'a'), []);
  assert.deepEqual(searchSegments(segments, 'aa', 2), [0, 1]);
});

test('snippet cuts the line around the match', () => {
  const text = 'It is a way I have of driving off the spleen and regulating the circulation.';
  assert.deepEqual(snippet(text, 'spleen', 10), { before: '…g off the ', match: 'spleen', after: ' and regul…' });
  assert.deepEqual(snippet('Short line', 'short'), { before: '', match: 'Short', after: ' line' });
});

test('snippet keeps accented letters of the original text', () => {
  assert.deepEqual(snippet("L'été arrive", 'ETE'), { before: "L'", match: 'été', after: ' arrive' });
});
