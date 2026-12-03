import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanAudiobookTitle, findTitlePart, isFullRecording } from '../src/utils/audiobookTitle.ts';

const LIBRIVOX = 'LibriVox Audiobooks';
const GREATEST = 'Greatest AudioBooks';

test('cleanAudiobookTitle reads title and author from real channel titles', () => {
  const cases = [
    ['Moby Dick by Herman Melville | Full Audiobook | LibriVox', undefined, 'Moby Dick', 'Herman Melville'],
    ['THE TIME MACHINE - H.G. Wells (FULL AudioBook) | Greatest AudioBooks', undefined, 'The Time Machine', 'H.G. Wells'],
    ['Pride and Prejudice | Jane Austen | Full Audiobook', undefined, 'Pride and Prejudice', 'Jane Austen'],
    ['Sherlock Holmes: A Study in Scarlet 🎧 Audiobook', undefined, 'Sherlock Holmes: A Study in Scarlet', ''],
    ['Four Max Carrados Detective Stories by Ernest BRAMAH | Full Audio Book', LIBRIVOX, 'Four Max Carrados Detective Stories', 'Ernest Bramah'],
    ['The Railway Children by E. NESBIT read by Karen Savage | Full Audio Book', LIBRIVOX, 'The Railway Children', 'E. Nesbit'],
    ['The Dunwich Horror by H. P. LOVECRAFT read by Mark Nelson | Full Audio Book', LIBRIVOX, 'The Dunwich Horror', 'H. P. Lovecraft'],
    ['HAMLET by William Shakespeare - FULL #audiobook 🎧📖 | Greatest🌟AudioBooks', GREATEST, 'Hamlet', 'William Shakespeare'],
    ["LOVE'S LABOUR'S LOST by William Shakespeare - FULL AudioBook | Greatest AudioBooks", GREATEST, "Love's Labour's Lost", 'William Shakespeare'],
    ['Siddhartha - FULL AudioBook 🎧📖 - by Hermann Hesse - Buddhist Religion & Spirituality Novel', GREATEST, 'Siddhartha', 'Hermann Hesse'],
    ['The Adventures of Sherlock Holmes - FULL Audio Book - Sir Arthur Conan Doyle - Detective - Mystery', GREATEST, 'The Adventures of Sherlock Holmes', 'Sir Arthur Conan Doyle'],
    ['The Wonderful Wizard of Oz - FULL AudioBook - Original Version by L. Frank Baum V1', GREATEST, 'The Wonderful Wizard of Oz', 'L. Frank Baum'],
    ['A PRINCESS OF MARS - FULL AudioBook | by Edgar Rice Burroughs V3', GREATEST, 'A Princess of Mars', 'Edgar Rice Burroughs'],
    ['🕵️ Sherlock Holmes: THE SIGN OF THE FOUR - FULL AudioBook 🎧📖 | Greatest🌟AudioBooks', GREATEST, 'Sherlock Holmes: The Sign of the Four', ''],
    ['🕵️‍♂️ SHERLOCK HOLMES The Hound of the Baskervilles-Sir Arthur Conan Doyle🎧📖 Greatest🌟AudioBooks', GREATEST, 'Sherlock Holmes The Hound of the Baskervilles', 'Sir Arthur Conan Doyle'],
    ['Romantic Poetry Collection Volume 1 - FULL AudioBook | Greatest AudioBooks | Poems Poetry Poets', GREATEST, 'Romantic Poetry Collection Volume 1', ''],
    ['THE IRON HEEL  - FULL Audio Book - by Jack London - Dystopian Fiction', GREATEST, 'The Iron Heel', 'Jack London'],
  ];

  for (const [raw, channel, title, author] of cases) {
    assert.deepEqual(cleanAudiobookTitle(raw, channel), { title, author }, raw);
  }
});

test('cleanAudiobookTitle keeps the part of a multi-part upload at the end of the title', () => {
  const cases = [
    ['The Romance of the Forest by Ann RADCLIFFE read by Various Part 1/2 | Full Audio Book', 'The Romance of the Forest, Part 1 of 2', 'Ann Radcliffe'],
    ['🥀The Beautiful and Damned by F. Scott Fitzgerald - FULL 🎧📖 (1 of 3) | Greatest🌟AudioBooks V2', 'The Beautiful and Damned, Part 1 of 3', 'F. Scott Fitzgerald'],
    ['AFTER LONDON, OR WILD ENGLAND by Richard Jefferies (P1of2) - FULL AudioBook 🎧📖 | Greatest🌟AudioBooks', 'After London, or Wild England, Part 1 of 2', 'Richard Jefferies'],
    ['🕵️‍♂️ SHERLOCK HOLMES: The Adventure of the Priory School P1- FULL AudioBook 🎧📖Greatest🌟AudioBooks', 'Sherlock Holmes: The Adventure of the Priory School, Part 1', ''],
  ];

  for (const [raw, title, author] of cases) {
    assert.deepEqual(cleanAudiobookTitle(raw), { title, author }, raw);
  }
});

test('cleanAudiobookTitle keeps Roman numerals and a short word in capitals', () => {
  const result = cleanAudiobookTitle('The History of the Decline and Fall of the Roman Empire Vol. I by Edward GIBBON | Full Audio Book');

  assert.equal(result.title, 'The History of the Decline and Fall of the Roman Empire Vol. I');
  assert.equal(result.author, 'Edward Gibbon');
});

test('cleanAudiobookTitle leaves the author empty instead of using the channel', () => {
  const result = cleanAudiobookTitle('Pollyanna - FULL AudioBook | Greatest AudioBooks V1', GREATEST);

  assert.deepEqual(result, { title: 'Pollyanna', author: '' });
});

test('cleanAudiobookTitle falls back to the raw title when nothing is left', () => {
  assert.equal(cleanAudiobookTitle('Full Audiobook').title, 'Full Audiobook');
  assert.equal(cleanAudiobookTitle('🎧📖').title, '🎧📖');
});

test('findTitlePart reads the part and the number of parts', () => {
  assert.deepEqual(findTitlePart('War and Peace by Leo Tolstoy Part 2/3 | Full Audio Book'), { index: 2, total: 3 });
  assert.deepEqual(findTitlePart('ANNA KARENINA by Leo Tolstoy - Part 1 - FULL AudioBook'), { index: 1, total: null });
  assert.deepEqual(findTitlePart('A Room With A View (P2 of 2) AudioBook'), { index: 2, total: 2 });
  assert.equal(findTitlePart('Moby Dick by Herman Melville | Full Audiobook'), null);
});

test('isFullRecording skips summaries, analyses and reviews, in Arabic and English', () => {
  assert.equal(isFullRecording('رواية مسموعة | رجال في الشمس - غسان كنفاني'), true);
  assert.equal(isFullRecording('رجال في الشمس | غسان كنفاني - تلخيص وتحليل كامل'), false);
  assert.equal(isFullRecording('Men in the Sun: book review'), false);
  assert.equal(isFullRecording('Men in the Sun (full audiobook)'), true);
});
