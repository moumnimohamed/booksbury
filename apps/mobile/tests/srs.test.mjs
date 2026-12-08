import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  allCardIdsOldestFirst,
  dueCardIds,
  dueCount,
  intervalLabel,
  isDue,
  nextIntervalDays,
  RATING_LABEL_KEYS,
  RATINGS,
  reviewMinutes,
  schedule,
} from '../src/utils/srs.ts';
import { translatorFor } from './helpers/translator.mjs';

const t = translatorFor('en');

const MINUTE = 60_000;
const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

test('nextIntervalDays gives a new card 1, 3 or 7 days, and 0 for Again', () => {
  assert.equal(nextIntervalDays(0, 'again'), 0);
  assert.equal(nextIntervalDays(0, 'hard'), 1);
  assert.equal(nextIntervalDays(0, 'good'), 3);
  assert.equal(nextIntervalDays(0, 'easy'), 7);
});

test('nextIntervalDays grows an existing interval, more for easier ratings', () => {
  assert.equal(nextIntervalDays(10, 'hard'), 12);
  assert.equal(nextIntervalDays(10, 'good'), 25);
  assert.equal(nextIntervalDays(10, 'easy'), 40);
  assert.equal(nextIntervalDays(10, 'again'), 0);
});

test('nextIntervalDays moves a card forward by a day at least', () => {
  assert.equal(nextIntervalDays(1, 'hard'), 2);
  assert.equal(nextIntervalDays(3, 'hard'), 4);
});

test('schedule brings an Again card back in ten minutes', () => {
  assert.deepEqual(schedule({ intervalDays: 12 }, 'again', NOW), { intervalDays: 0, dueAt: NOW + 10 * MINUTE, reviewedAt: NOW });
});

test('schedule sets the due date from the new interval', () => {
  assert.deepEqual(schedule({}, 'good', NOW), { intervalDays: 3, dueAt: NOW + 3 * DAY, reviewedAt: NOW });
  assert.deepEqual(schedule({ intervalDays: 3 }, 'good', NOW), { intervalDays: 8, dueAt: NOW + 8 * DAY, reviewedAt: NOW });
});

test('isDue is true for a card never reviewed and for a past due date', () => {
  assert.equal(isDue({}, NOW), true);
  assert.equal(isDue({ dueAt: NOW - 1 }, NOW), true);
  assert.equal(isDue({ dueAt: NOW }, NOW), true);
  assert.equal(isDue({ dueAt: NOW + 1 }, NOW), false);
});

test('dueCardIds lists the most overdue first, then new cards from the oldest', () => {
  const cards = [
    { id: 'new-late', createdAt: 20 },
    { id: 'later', createdAt: 1, dueAt: NOW + DAY },
    { id: 'overdue', createdAt: 2, dueAt: NOW - DAY },
    { id: 'new-early', createdAt: 10 },
    { id: 'very-overdue', createdAt: 3, dueAt: NOW - 5 * DAY },
  ];
  assert.deepEqual(dueCardIds(cards, NOW), ['very-overdue', 'overdue', 'new-early', 'new-late']);
  assert.equal(dueCount(cards, NOW), 4);
});

test('allCardIdsOldestFirst starts with cards never reviewed, then the one reviewed longest ago', () => {
  const cards = [
    { id: 'recent', createdAt: 1, reviewedAt: 500 },
    { id: 'new-b', createdAt: 9 },
    { id: 'old', createdAt: 2, reviewedAt: 100 },
    { id: 'new-a', createdAt: 4 },
  ];
  assert.deepEqual(allCardIdsOldestFirst(cards), ['new-a', 'new-b', 'old', 'recent']);
});

test('reviewMinutes is at least one minute', () => {
  assert.equal(reviewMinutes(1), 1);
  assert.equal(reviewMinutes(3), 1);
  assert.equal(reviewMinutes(9), 3);
});

test('intervalLabel says when the card returns, in the largest fitting unit', () => {
  assert.equal(intervalLabel(t, 0, 'again'), '10 min');
  assert.equal(intervalLabel(t, 0, 'good'), '3 d');
  assert.equal(intervalLabel(t, 10, 'good'), '4 wk');
  assert.equal(intervalLabel(t, 40, 'good'), '3 mo');
  assert.equal(intervalLabel(t, 200, 'easy'), '2 yr');
});

test('intervalLabel is written in the language of the translator', () => {
  const french = translatorFor('fr');
  assert.equal(intervalLabel(french, 0, 'good'), '3 j');
  assert.equal(intervalLabel(french, 200, 'easy'), '2 ans');
  assert.equal(intervalLabel(translatorFor('ar'), 0, 'good'), '3 أيام');
});

test('RATING_LABEL_KEYS names a text for every rating', () => {
  assert.deepEqual(
    RATINGS.map((rating) => t(RATING_LABEL_KEYS[rating])),
    ['Again', 'Hard', 'Good', 'Easy'],
  );
});
