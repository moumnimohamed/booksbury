import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isSpeakable, MAX_SENTENCE_CHARS, splitParagraphs, splitSentences, toReadingText } from '../src/utils/readingText.ts';

test('splitSentences cuts at end marks and keeps closing quotes with the sentence', () => {
  const sentences = splitSentences('It was late. "Are you there?" she asked! Nobody answered…');

  assert.deepEqual(sentences, ['It was late.', '"Are you there?"', 'she asked!', 'Nobody answered…']);
});

test('splitSentences does not cut after titles, initials or French abbreviations', () => {
  const sentences = splitSentences('Mr. Smith met J. R. R. Tolkien. M. Dupont was there too.');

  assert.deepEqual(sentences, ['Mr. Smith met J. R. R. Tolkien.', 'M. Dupont was there too.']);
});

test('splitSentences cuts Arabic text at the Arabic question mark and the dot', () => {
  const sentences = splitSentences('أين الكتاب؟ إنه على الطاولة.');

  assert.deepEqual(sentences, ['أين الكتاب؟', 'إنه على الطاولة.']);
});

test('splitSentences cuts a very long sentence at a comma, never inside a word', () => {
  const clause = 'the wind blew over the hills and through the empty valley';
  const long = Array.from({ length: 10 }, () => clause).join(', ') + '.';

  const pieces = splitSentences(long);

  assert.ok(pieces.length > 1);
  for (const piece of pieces) assert.ok(piece.length <= MAX_SENTENCE_CHARS + 1, `${piece.length} chars`);
  assert.equal(pieces.join(' '), long);
});

test('splitParagraphs joins wrapped lines when paragraphs are separated by blank lines', () => {
  const paragraphs = splitParagraphs('First line\nwrapped here.\n\nSecond paragraph.');

  assert.deepEqual(paragraphs, ['First line wrapped here.', 'Second paragraph.']);
});

test('splitParagraphs uses one paragraph per line when the text has no blank line', () => {
  assert.deepEqual(splitParagraphs('One.\nTwo.\r\nThree.'), ['One.', 'Two.', 'Three.']);
});

test('toReadingText numbers sentences across paragraphs', () => {
  const reading = toReadingText('Go. Stop.\n\nEnd.');

  assert.deepEqual(
    reading.sentences.map((sentence) => [sentence.text, sentence.paragraph]),
    [
      ['Go.', 0],
      ['Stop.', 0],
      ['End.', 1],
    ],
  );
  assert.deepEqual(reading.paragraphs, [
    { first: 0, last: 1 },
    { first: 2, last: 2 },
  ]);
});

test('isSpeakable skips scene breaks made of symbols', () => {
  assert.equal(isSpeakable('* * *'), false);
  assert.equal(isSpeakable('---'), false);
  assert.equal(isSpeakable('Chapter 2'), true);
  assert.equal(isSpeakable('٣'), true);
});
