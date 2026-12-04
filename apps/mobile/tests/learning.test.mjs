import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applySwipe, buildDeck, KNOWN_AFTER, learningCounts, mergeRemoteProgress, sendBackToLearning, statusOf, wordsGained } from '../src/utils/learning.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

const session = (index) => ({ now: NOW + index * DAY, sessionId: `s${index}`, day: `2027-01-0${index + 1}` });

/** Swipes one card through several sessions and returns the last change. */
const swipeSessions = (results, start = null) => {
  let progress = start;
  let change = null;
  results.forEach((result, index) => {
    change = applySwipe(progress, 'card_1', result, session(index));
    progress = change.progress;
  });
  return change;
};

test('statusOf calls a card without progress new', () => {
  assert.equal(statusOf(undefined), 'new');
  assert.equal(statusOf(null), 'new');
});

test('applySwipe makes a card known after three right swipes in three sessions', () => {
  assert.equal(KNOWN_AFTER, 3);
  assert.equal(swipeSessions(['right']).progress.status, 'learning');
  assert.equal(swipeSessions(['right', 'right']).progress.correctStreak, 2);
  const third = swipeSessions(['right', 'right', 'right']);
  assert.equal(third.progress.status, 'known');
  assert.equal(third.progress.knownAt, session(2).now);
  assert.equal(third.event.becameKnown, true);
  assert.equal(third.event.statusAfter, 'known');
});

test('applySwipe resets the count on a left swipe and marks the card to review', () => {
  const change = swipeSessions(['right', 'right', 'left']);
  assert.equal(change.progress.status, 'to_review');
  assert.equal(change.progress.correctStreak, 0);
  assert.equal(change.progress.wrongCount, 1);
  assert.equal(change.progress.rightCount, 2);
  // The count starts again: three new right swipes are needed.
  assert.equal(swipeSessions(['right', 'right', 'left', 'right', 'right']).progress.status, 'learning');
  assert.equal(swipeSessions(['right', 'right', 'left', 'right', 'right', 'right']).progress.status, 'known');
});

test('applySwipe counts a card once per session', () => {
  const first = applySwipe(null, 'card_1', 'right', session(0));
  assert.equal(applySwipe(first.progress, 'card_1', 'right', session(0)), null);
  assert.equal(applySwipe(first.progress, 'card_1', 'left', session(0)), null);
});

test('applySwipe logs the event with the local day and the session', () => {
  const { event } = applySwipe(null, 'card_9', 'left', session(1));
  assert.deepEqual(event, { cardId: 'card_9', result: 'left', sessionId: 's1', statusAfter: 'to_review', becameKnown: false, day: '2027-01-02', createdAt: session(1).now });
});

test('sendBackToLearning brings a known word back with a fresh count', () => {
  const known = swipeSessions(['right', 'right', 'right']).progress;
  const { progress, event } = sendBackToLearning(known, 'card_1', { now: NOW + 10 * DAY, day: '2027-01-11' });
  assert.equal(progress.status, 'learning');
  assert.equal(progress.correctStreak, 0);
  assert.equal(progress.knownAt, null);
  assert.equal(progress.lastSessionId, null);
  assert.equal(event.result, 'reset');
});

const card = (id, createdAt) => ({ id, createdAt });
const progressWith = (status, extra = {}) => ({ cardId: 'x', status, correctStreak: 0, rightCount: 0, wrongCount: 0, lastSessionId: null, lastReviewedAt: null, knownAt: null, updatedAt: 0, ...extra });

test('buildDeck puts cards to review first, then learning, then new, and leaves known cards out', () => {
  const cards = [card('new_old', 1), card('new_young', 9), card('learning', 5), card('review', 7), card('known', 2)];
  const progress = { learning: progressWith('learning'), review: progressWith('to_review'), known: progressWith('known') };
  assert.deepEqual(buildDeck(cards, progress, 'all'), ['review', 'learning', 'new_old', 'new_young']);
});

test('buildDeck keeps only the cards to review in the weekly deck', () => {
  const cards = [card('a', 1), card('b', 2), card('c', 3)];
  const progress = { a: progressWith('to_review'), b: progressWith('learning'), c: progressWith('to_review') };
  assert.deepEqual(buildDeck(cards, progress, 'weekly'), ['a', 'c']);
  assert.deepEqual(buildDeck(cards, {}, 'weekly'), []);
});

test('wordsGained lists known cards, the most recently learned first', () => {
  const cards = [card('a', 1), card('b', 2), card('c', 3)];
  const progress = { a: progressWith('known', { knownAt: 10 }), b: progressWith('learning'), c: progressWith('known', { knownAt: 30 }) };
  assert.deepEqual(
    wordsGained(cards, progress).map((item) => item.id),
    ['c', 'a'],
  );
});

test('learningCounts counts every card once and ignores progress of deleted cards', () => {
  const cards = [card('a', 1), card('b', 2), card('c', 3), card('d', 4)];
  const progress = { a: progressWith('known'), b: progressWith('to_review'), c: progressWith('learning'), gone: progressWith('known') };
  assert.deepEqual(learningCounts(cards, progress), { total: 4, new: 1, learning: 1, toReview: 1, known: 1 });
});

test('mergeRemoteProgress takes the newer value of each card and keeps writes still waiting', () => {
  const at = (status, updatedAt) => progressWith(status, { updatedAt });
  const local = { a: { ...at('learning', 5), cardId: 'a' }, b: { ...at('known', 50), cardId: 'b' }, c: { ...at('to_review', 9), cardId: 'c' }, gone: { ...at('learning', 1), cardId: 'gone' } };
  const remote = [
    { ...at('known', 10), cardId: 'a' },
    { ...at('learning', 20), cardId: 'b' },
    { ...at('learning', 99), cardId: 'c' },
    { ...at('to_review', 3), cardId: 'new_elsewhere' },
  ];
  const { progress, toSend } = mergeRemoteProgress(local, remote, new Set(['c']));
  assert.equal(progress.a.status, 'known');
  assert.equal(progress.b.status, 'known');
  assert.equal(progress.c.status, 'to_review');
  assert.equal(progress.new_elsewhere.status, 'to_review');
  assert.equal(progress.gone, undefined);
  assert.deepEqual(toSend, ['b']);
});
