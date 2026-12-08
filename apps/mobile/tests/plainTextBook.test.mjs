import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalizeText, parsePlainText, splitChapters, splitIntoParts } from '../src/utils/plainTextBook.ts';

const paragraph = (words) => Array.from({ length: words }, (_, index) => `word${index}`).join(' ') + '.';

test('normalizeText removes the byte order mark, Windows line ends and runs of blank lines', () => {
  assert.equal(normalizeText('﻿Hello  world\r\n\r\n\r\n\r\nBye\t!'), 'Hello world\n\nBye !');
});

test('splitChapters finds English, French and Arabic chapter headings', () => {
  const text = ['Chapter 1', '', 'It begins.', '', 'CHAPITRE II', '', 'Ça continue.', '', 'الفصل الثالث', '', 'النهاية.'].join('\n');

  const chapters = splitChapters(text);

  assert.deepEqual(
    chapters.map((chapter) => chapter.title),
    ['Chapter 1', 'CHAPITRE II', 'الفصل الثالث'],
  );
  assert.equal(chapters[1].text, 'Ça continue.');
});

test('splitChapters joins a heading with the short title line under it', () => {
  const text = ['CHAPTER I.', 'The Beginning', '', 'Once upon a time.', '', 'CHAPTER II.', 'The End', '', 'And then it ended.'].join('\n');

  const chapters = splitChapters(text);

  assert.deepEqual(
    chapters.map((chapter) => chapter.title),
    ['CHAPTER I: The Beginning', 'CHAPTER II: The End'],
  );
  assert.equal(chapters[0].text, 'Once upon a time.');
});

test('splitChapters ignores a sentence that only starts with the word chapter', () => {
  const text = 'Chapter after chapter, the story went on and on without any real end in sight for anyone.\n\nMore text.';

  const chapters = splitChapters(text);

  assert.equal(chapters.length, 1);
  assert.equal(chapters[0].title, null);
});

test('splitChapters keeps a long text before the first heading as an untitled chapter', () => {
  const preamble = paragraph(100);
  const text = [preamble, '', 'Chapter 1', '', 'One.', '', 'Chapter 2', '', 'Two.'].join('\n');

  const chapters = splitChapters(text);

  assert.equal(chapters.length, 3);
  assert.equal(chapters[0].title, null);
});

test('splitIntoParts cuts a text without headings at paragraph breaks', () => {
  const text = Array.from({ length: 6 }, () => paragraph(50)).join('\n\n');

  const parts = splitIntoParts(text, 600);

  assert.ok(parts.length >= 2);
  assert.ok(parts.every((part) => part.title === null));
  assert.equal(parts.map((part) => part.text).join('\n\n'), text);
});

test('parsePlainText uses the first line as the title when none is given', () => {
  const book = parsePlainText('My Story\n\nIt was a dark night.', '  ');

  assert.equal(book.title, 'My Story');
  assert.equal(book.language, null);
  assert.equal(book.chapters.length, 1);
});
