import assert from 'node:assert/strict';
import { test } from 'node:test';

import { enqueue, markDone, markFailed, nextRetryAt, nextWakeAt, outcomeOf, readyItems } from '../src/utils/outbox.ts';

const NOW = 1_800_000_000_000;

const item = (id, kind, rowId, extra = {}) => ({ id, kind, rowId, payload: { id }, attempts: 0, nextAttemptAt: NOW, ...extra });

test('enqueue keeps every swipe event, in order', () => {
  const queue = [item('e1', 'event', 'ev_1'), item('e2', 'event', 'ev_2')].reduce(enqueue, []);
  assert.deepEqual(
    enqueue(queue, item('e3', 'event', 'ev_3')).map((entry) => entry.id),
    ['e1', 'e2', 'e3'],
  );
});

test('enqueue keeps only the latest progress of a card, and leaves events alone', () => {
  const queue = [item('e1', 'event', 'ev_1'), item('p1', 'progress', 'card_1'), item('p2', 'progress', 'card_2')].reduce(enqueue, []);
  const next = enqueue(queue, item('p3', 'progress', 'card_1'));
  assert.deepEqual(
    next.map((entry) => entry.id),
    ['e1', 'p2', 'p3'],
  );
  // Deleting a card replaces its pending progress.
  assert.deepEqual(
    enqueue(next, item('d1', 'deleteProgress', 'card_2')).map((entry) => entry.id),
    ['e1', 'p3', 'd1'],
  );
});

test('enqueue keeps only the latest settings', () => {
  const queue = [item('s1', 'settings', 'user_1'), item('p1', 'progress', 'card_1')].reduce(enqueue, []);
  assert.deepEqual(
    enqueue(queue, item('s2', 'settings', 'user_1')).map((entry) => entry.id),
    ['p1', 's2'],
  );
});

test('readyItems skips the items waiting for their retry time', () => {
  const queue = [item('a', 'event', 'ev_1'), item('b', 'event', 'ev_2', { nextAttemptAt: NOW + 5000 })];
  assert.deepEqual(
    readyItems(queue, NOW).map((entry) => entry.id),
    ['a'],
  );
  assert.equal(readyItems(queue, NOW + 5000).length, 2);
});

test('nextRetryAt doubles the wait after each failure, up to five minutes', () => {
  assert.equal(nextRetryAt(1, NOW) - NOW, 2000);
  assert.equal(nextRetryAt(2, NOW) - NOW, 4000);
  assert.equal(nextRetryAt(3, NOW) - NOW, 8000);
  assert.equal(nextRetryAt(20, NOW) - NOW, 5 * 60_000);
});

test('markFailed counts the attempt and pushes the item back, markDone removes it', () => {
  const queue = [item('a', 'event', 'ev_1'), item('b', 'event', 'ev_2')];
  const failed = markFailed(queue, 'a', NOW);
  assert.equal(failed[0].attempts, 1);
  assert.equal(failed[0].nextAttemptAt, NOW + 2000);
  assert.deepEqual(
    markDone(failed, 'a').map((entry) => entry.id),
    ['b'],
  );
});

test('nextWakeAt gives the earliest retry, or null for an empty queue', () => {
  assert.equal(nextWakeAt([]), null);
  assert.equal(nextWakeAt([item('a', 'event', 'x', { nextAttemptAt: NOW + 9 }), item('b', 'event', 'y', { nextAttemptAt: NOW + 3 })]), NOW + 3);
});

test('outcomeOf treats an event already saved and a row already deleted as done', () => {
  assert.equal(outcomeOf('event', 201), 'done');
  assert.equal(outcomeOf('event', 409), 'done');
  assert.equal(outcomeOf('deleteProgress', 404), 'done');
  assert.equal(outcomeOf('progress', 409), 'refused');
});

test('outcomeOf retries offline and passing errors, and gives up on refused data', () => {
  assert.equal(outcomeOf('event', null), 'retry');
  assert.equal(outcomeOf('progress', 503), 'retry');
  assert.equal(outcomeOf('progress', 429), 'retry');
  assert.equal(outcomeOf('settings', 401), 'retry');
  assert.equal(outcomeOf('event', 400), 'refused');
  assert.equal(outcomeOf('progress', 403), 'refused');
});
