import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lineHeightFor, typography } from '../src/theme/tokens.ts';

test('lineHeightFor keeps the DESIGN.md line height for Latin text', () => {
  for (const variant of Object.keys(typography)) {
    assert.equal(lineHeightFor(variant), typography[variant].lineHeight);
  }
});

test('lineHeightFor gives Arabic text a taller line, so the dots of its letters are not cut', () => {
  assert.equal(lineHeightFor('display', true), 55);
  assert.equal(lineHeightFor('body', true), 26);
  for (const variant of Object.keys(typography)) {
    assert.ok(lineHeightFor(variant, true) >= typography[variant].lineHeight);
  }
});
