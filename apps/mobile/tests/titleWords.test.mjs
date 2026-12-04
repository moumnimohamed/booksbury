import assert from 'node:assert/strict';
import { test } from 'node:test';

import { titleWords } from '../src/utils/titleWords.ts';

test('titleWords splits a title on spaces and drops the empty ones', () => {
  assert.deepEqual(titleWords("  Salam!  I'm Dunkey "), ['Salam!', "I'm", 'Dunkey']);
  assert.deepEqual(titleWords('سلام يوسف'), ['سلام', 'يوسف']);
  assert.deepEqual(titleWords('   '), []);
});
