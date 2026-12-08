import assert from 'node:assert/strict';
import { test } from 'node:test';

import { estimatedListeningSec, readingRatio, textChapterTitle } from '../src/utils/textBookFormat.ts';

import { translatorFor } from './helpers/translator.mjs';

const bookWith = (...charCounts) => ({ chapters: charCounts.map((charCount, index) => ({ id: `c${index}`, index, title: null, charCount })) });

test('readingRatio counts the chapters before and the share of sentences heard in the current one', () => {
  const book = bookWith(1000, 1000, 2000);

  assert.equal(readingRatio(book, 0, 0, 10), 0);
  assert.equal(readingRatio(book, 1, 0, 10), 0.25);
  assert.equal(readingRatio(book, 2, 5, 10), 0.75);
});

test('readingRatio stays between 0 and 1 and is 0 for an empty book', () => {
  assert.equal(readingRatio(bookWith(100), 0, 50, 10), 1);
  assert.equal(readingRatio(bookWith(), 0, 0, 0), 0);
  assert.equal(readingRatio(bookWith(100, 100), 1, 3, 0), 0.5);
});

test('estimatedListeningSec reads about 900 characters a minute', () => {
  assert.equal(estimatedListeningSec(bookWith(900, 900)), 120);
});

test('textChapterTitle uses the chapter title or numbers the part', () => {
  const t = translatorFor('en');

  assert.equal(textChapterTitle({ index: 2, title: 'The Storm' }, t), 'The Storm');
  assert.equal(textChapterTitle({ index: 2, title: null }, t), 'Part 3');
});
