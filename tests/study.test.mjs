import assert from 'node:assert/strict';
import { test } from 'node:test';

import { studyCounts, studyOrder } from '../src/utils/study.ts';

const card = (id, status, reviewedAt, createdAt = 0) => ({ id, status, reviewedAt, createdAt });

test('studyOrder puts cards still being learned first, then new, then known', () => {
  const cards = [card('k', 'known', 10), card('n', undefined, undefined, 5), card('l', 'learning', 20)];
  assert.deepEqual(studyOrder(cards), ['l', 'n', 'k']);
});

test('studyOrder shows the card seen longest ago first within a group', () => {
  const cards = [card('a', 'learning', 300), card('b', 'learning', 100), card('c', undefined, undefined, 50), card('d', undefined, undefined, 10)];
  assert.deepEqual(studyOrder(cards), ['b', 'a', 'd', 'c']);
});

test('studyCounts counts known, learning and new cards', () => {
  const cards = [card('a', 'known'), card('b', 'learning'), card('c'), card('d', 'known')];
  assert.deepEqual(studyCounts(cards), { known: 2, learning: 1, fresh: 1 });
  assert.deepEqual(studyCounts([]), { known: 0, learning: 0, fresh: 0 });
});
