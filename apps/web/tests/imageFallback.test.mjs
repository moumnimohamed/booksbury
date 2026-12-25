import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ImageProvidersFailed, tryImageProviders } from '../src/lib/imageFallback.ts';

test('tries connected AIs in order until the last succeeds', async () => {
  const providers = ['first', 'second', 'last'].map((name) => ({ name }));
  const attempts = [];
  const progress = [];
  const failuresSeen = [];
  const { result, failures } = await tryImageProviders(providers, async (provider) => {
    attempts.push(provider.name);
    if (provider.name !== 'last') throw new Error(`${provider.name} failed`);
    return 'image bytes';
  }, (provider, index, total) => progress.push([provider.name, index, total]),
  (failure) => failuresSeen.push(failure.provider));
  assert.equal(result, 'image bytes');
  assert.deepEqual(attempts, ['first', 'second', 'last']);
  assert.deepEqual(failures.map((failure) => failure.provider), ['first', 'second']);
  assert.deepEqual(failuresSeen, ['first', 'second']);
  assert.deepEqual(progress.at(-1), ['last', 3, 3]);
});

test('reports every provider if all fail', async () => {
  const providers = [{ name: 'one' }, { name: 'two' }];
  await assert.rejects(() => tryImageProviders(providers, async () => { throw new Error('unavailable'); }, () => {}),
    (error) => error instanceof ImageProvidersFailed && error.failures.length === 2);
});
