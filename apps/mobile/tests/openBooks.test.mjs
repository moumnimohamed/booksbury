import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MIN_BOOK_SEC, interleaveUnique, isSuggestibleBook } from '../src/utils/openBooks.ts';

test('isSuggestibleBook keeps whole books and first parts that last at least 20 minutes', () => {
  assert.equal(isSuggestibleBook(null, 3 * 3600), true);
  assert.equal(isSuggestibleBook({ index: 1, total: 3 }, 3 * 3600), true);
  assert.equal(isSuggestibleBook(null, MIN_BOOK_SEC), true);
});

test('isSuggestibleBook drops later parts and short clips', () => {
  assert.equal(isSuggestibleBook({ index: 2, total: 3 }, 3 * 3600), false);
  assert.equal(isSuggestibleBook(null, 60), false);
});

test('isSuggestibleBook keeps a video whose length is unknown', () => {
  assert.equal(isSuggestibleBook(null, 0), true);
});

test('interleaveUnique takes turns between lists and skips repeated keys', () => {
  const merged = interleaveUnique(
    [
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      [{ id: 'x' }, { id: 'a' }],
    ],
    (item) => item.id,
  );

  assert.deepEqual(
    merged.map((item) => item.id),
    ['a', 'x', 'b', 'c'],
  );
});

test('interleaveUnique returns the other list when one is empty', () => {
  assert.deepEqual(interleaveUnique([[], ['a', 'b']], (item) => item), ['a', 'b']);
  assert.deepEqual(interleaveUnique([], (item) => item), []);
});
