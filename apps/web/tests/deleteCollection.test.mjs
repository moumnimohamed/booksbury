import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteCollectionCards } from '../src/lib/deleteCollection.ts';

test('deletes every card before its collection and retries a rate limit', async () => {
  const actions = [];
  const progress = [];
  let throttled = false;
  await deleteCollectionCards(['a', 'b'], async (id) => {
    actions.push(`card:${id}`);
    if (id === 'b' && !throttled) { throttled = true; throw { code: 429 }; }
  }, async () => { actions.push('collection'); }, (done, total) => progress.push([done, total]),
  { intervalMs: 0, rateLimitWaitMs: 0 });
  assert.deepEqual(actions, ['card:a', 'card:b', 'card:b', 'collection']);
  assert.deepEqual(progress, [[0, 2], [1, 2], [2, 2]]);
});

test('keeps collection when a card cannot be deleted', async () => {
  let collectionRemoved = false;
  await assert.rejects(() => deleteCollectionCards(['a', 'b'], async (id) => {
    if (id === 'b') throw new Error('offline');
  }, async () => { collectionRemoved = true; }, () => {}, { intervalMs: 0 }), /offline/);
  assert.equal(collectionRemoved, false);
});
