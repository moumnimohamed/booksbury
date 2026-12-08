import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bookMeta, chapterCountLabel, formatDate } from '../src/utils/bookFormat.ts';

import { translatorFor } from './helpers/translator.mjs';

const t = translatorFor('en');

const bookWith = (chapterCount, changes = {}) => ({
  title: 'Moby Dick',
  author: 'Herman Melville',
  durationSec: 0,
  audioSource: { kind: 'remote', url: 'https://example.org/moby.mp3' },
  chapters: Array.from({ length: chapterCount }, (_, index) => ({ id: `c${index}`, index, title: `Chapter ${index + 1}`, startSec: 0 })),
  ...changes,
});

test('chapterCountLabel counts the chapters and uses the singular for one', () => {
  assert.equal(chapterCountLabel(bookWith(12), t), '12 chapters');
  assert.equal(chapterCountLabel(bookWith(1), t), '1 chapter');
});

test('chapterCountLabel uses the Arabic plural forms', () => {
  const arabic = translatorFor('ar');

  assert.equal(chapterCountLabel(bookWith(2), arabic), 'فصلان');
  assert.equal(chapterCountLabel(bookWith(5), arabic), '5 فصول');
  assert.equal(chapterCountLabel(bookWith(12), arabic), '12 فصلًا');
});

test('bookMeta joins the chapters, the length and the listening progress', () => {
  const book = bookWith(12, { durationSec: 5 * 3600 + 20 * 60 });

  assert.equal(bookMeta(book, t, { positionSec: 7680, durationSec: 19200, finished: false }), '12 chapters · 5h 20m · 40%');
  assert.equal(bookMeta(book, t, { positionSec: 19200, durationSec: 19200, finished: true }), '12 chapters · 5h 20m · Finished');
});

test('bookMeta says when a book that was not started has no audio', () => {
  assert.equal(bookMeta(bookWith(3, { audioSource: null }), t), '3 chapters · No audio yet');
});

test('bookMeta speaks French, with a space before the percent sign', () => {
  const french = translatorFor('fr');
  const book = bookWith(1, { durationSec: 2700 });

  assert.equal(bookMeta(book, french, { positionSec: 1350, durationSec: 2700, finished: false }), '1 chapitre · 45m · 50 %');
});

test('formatDate writes the day in the given language, not the one of the device', () => {
  const day = '2026-12-04T12:00:00Z';

  assert.equal(formatDate(day, t, 'en'), new Date(day).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' }));
  assert.match(formatDate(day, translatorFor('fr'), 'fr'), /déc/);
});

test('formatDate says "Unknown" for a missing or unreadable date', () => {
  assert.equal(formatDate(null, t, 'en'), 'Unknown');
  assert.equal(formatDate('not a date', t, 'en'), 'Unknown');
  assert.equal(formatDate(null, translatorFor('fr'), 'fr'), 'Inconnue');
});
