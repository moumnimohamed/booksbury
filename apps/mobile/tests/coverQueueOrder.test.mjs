import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coverQueueOrder } from '../src/utils/coverQueueOrder.ts';

const GENRES = ['drama', 'historical', 'fantasy', 'novel', 'detective'];

test('coverQueueOrder puts the favourite genres first, in their order', () => {
  assert.deepEqual(coverQueueOrder(GENRES, ['detective', 'fantasy']), ['detective', 'fantasy', 'drama', 'historical', 'novel']);
});

test('coverQueueOrder keeps the genre order without favourites', () => {
  assert.deepEqual(coverQueueOrder(GENRES, []), GENRES);
});

test('coverQueueOrder ignores unknown and repeated favourites', () => {
  assert.deepEqual(coverQueueOrder(GENRES, ['poetry', 'novel', 'novel']), ['novel', 'drama', 'historical', 'fantasy', 'detective']);
});
