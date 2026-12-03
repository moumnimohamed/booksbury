import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  BOOK_NEGATIVE_PROMPT,
  IMAGE_SIZES,
  IMAGE_STYLE,
  NEGATIVE_PROMPT,
  TITLE_LETTERING,
  buildBookCoverPrompt,
  buildPassagePrompt,
} from '../src/utils/coverPrompt.ts';

test('the style is flat design vector art, without naming any artist or channel', () => {
  assert.match(IMAGE_STYLE, /flat design vector art/);
  assert.doesNotMatch(IMAGE_STYLE, /Kurzgesagt|style of/i);
  assert.match(NEGATIVE_PROMPT, /photo, realistic/);
  assert.match(NEGATIVE_PROMPT, /gradient/);
});

test('pictures fill the whole frame, never a round badge on an empty canvas', () => {
  assert.match(IMAGE_STYLE, /continues past all four edges/);
  assert.doesNotMatch(IMAGE_STYLE, /simple background|rounded|minimalist/);
  for (const negative of [NEGATIVE_PROMPT, BOOK_NEGATIVE_PROMPT]) {
    assert.match(negative, /circular frame/);
    assert.match(negative, /round badge/);
    assert.match(negative, /isolated on white background/);
  }
});

test('buildPassagePrompt squeezes spaces and ends with the style', () => {
  const prompt = buildPassagePrompt('  Call me\n\nIshmael.  ');
  assert.equal(prompt, `a scene illustrating: Call me Ishmael., ${IMAGE_STYLE}`);
});

test('buildPassagePrompt keeps at most 300 characters of the passage', () => {
  const prompt = buildPassagePrompt('a'.repeat(1000));
  assert.equal(prompt, `a scene illustrating: ${'a'.repeat(300)}, ${IMAGE_STYLE}`);
});

test('buildBookCoverPrompt names the title and author and writes the title, without quotes in the title', () => {
  const prompt = buildBookCoverPrompt(' The "Hobbit" ', 'J. R. R. Tolkien');
  assert.equal(
    prompt,
    `a book cover illustration for "The Hobbit" by J. R. R. Tolkien, with the title "The Hobbit" written on it in ${TITLE_LETTERING}, ${IMAGE_STYLE}`,
  );
});

test('buildBookCoverPrompt leaves out an empty author', () => {
  assert.equal(
    buildBookCoverPrompt('Dune', '  '),
    `a book cover illustration for "Dune", with the title "Dune" written on it in ${TITLE_LETTERING}, ${IMAGE_STYLE}`,
  );
});

test('a book cover allows text, a flashcard scene does not', () => {
  assert.doesNotMatch(BOOK_NEGATIVE_PROMPT, /\b(letters|title)\b/);
  assert.match(NEGATIVE_PROMPT, /\btext\b/);
});

test('a book cover has the shape of the covers on screen', () => {
  const { width, height } = IMAGE_SIZES.book;
  assert.ok(Math.abs(width / height - 160 / 235) < 0.001);
  assert.equal(IMAGE_SIZES.card.width, IMAGE_SIZES.card.height);
});
