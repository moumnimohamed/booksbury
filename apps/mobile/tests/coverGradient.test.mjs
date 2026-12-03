import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coverGradients, coverText } from '../src/theme/tokens.ts';
import { gradientIndexFor } from '../src/utils/coverGradient.ts';

/** WCAG contrast ratio of two #rrggbb colours. */
const contrast = (first, second) => {
  const luminance = (hex) => {
    const [red, green, blue] = [1, 3, 5].map((start) => {
      const value = parseInt(hex.slice(start, start + 2), 16) / 255;
      return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

test('gradientIndexFor gives the same book the same gradient, whatever its case or spaces', () => {
  assert.equal(gradientIndexFor('Moby Dick', 12), gradientIndexFor('  moby dick ', 12));
});

test('gradientIndexFor stays inside the list, Arabic titles included', () => {
  for (const title of ['Moby Dick', 'رجال في الشمس', '', 'Pride and Prejudice']) {
    const index = gradientIndexFor(title, 12);
    assert.ok(index >= 0 && index < 12, `${title}: ${index}`);
  }
  assert.equal(gradientIndexFor('anything', 0), 0);
});

test('gradientIndexFor spreads a shelf of books over many gradients', () => {
  const titles = ['Moby Dick', 'Dracula', 'Emma', 'Frankenstein', 'Ulysses', 'The Raven', 'Persuasion', 'Middlemarch', 'Walden', 'Beowulf'];
  const used = new Set(titles.map((title) => gradientIndexFor(title, coverGradients.length)));
  assert.ok(used.size >= 6, `only ${used.size} gradients for 10 books`);
});

test('every cover gradient keeps the title at 7:1 and the author at 4.5:1 or better', () => {
  for (const { from, to } of coverGradients) {
    for (const stop of [from, to]) {
      assert.ok(contrast(coverText.title, stop) >= 7, `title on ${stop}`);
      assert.ok(contrast(coverText.author, stop) >= 4.5, `author on ${stop}`);
    }
  }
});
