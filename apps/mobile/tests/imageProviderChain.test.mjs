import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ChainError, fitSize, moveAmongShown, moveItem, orderByIds, rotate, runChain, shortAnswer, skippedSummary, withFirst } from '../src/utils/imageProviderChain.ts';

test('withFirst puts a connected AI before the saved order, without repeating it', () => {
  assert.deepEqual(withFirst(['flux', 'horde', 'chatgpt'], ['chatgpt']), ['chatgpt', 'flux', 'horde']);
  assert.deepEqual(withFirst([], ['chatgpt']), ['chatgpt']);
  assert.deepEqual(withFirst(['flux'], ['gemini', 'chatgpt']), ['gemini', 'chatgpt', 'flux']);
});

test('withFirst then orderByIds tries the connected AI first and keeps the others in their default order', () => {
  const all = [{ id: 'flux' }, { id: 'horde' }, { id: 'chatgpt' }];
  assert.deepEqual(
    orderByIds(all, withFirst([], ['chatgpt'])).map((provider) => provider.id),
    ['chatgpt', 'flux', 'horde'],
  );
});

const providers = [{ id: 'first', name: 'first' }, { id: 'second', name: 'second' }, { id: 'third', name: 'third' }];
const describe = (error) => ({ message: error.message, retryAfterSec: error.retryAfterSec ?? null, isOffline: error.isOffline ?? false });
const failure = (message, extra = {}) => Object.assign(new Error(message), extra);

test('rotate starts at the given provider and wraps around', () => {
  assert.deepEqual(rotate(['a', 'b', 'c'], 0), ['a', 'b', 'c']);
  assert.deepEqual(rotate(['a', 'b', 'c'], 1), ['b', 'c', 'a']);
  assert.deepEqual(rotate(['a', 'b', 'c'], 5), ['c', 'a', 'b']);
  assert.deepEqual(rotate([], 2), []);
});

test('runChain returns the first provider that works, without calling the next', async () => {
  const called = [];
  const { result, providerIndex } = await runChain(
    providers,
    0,
    async (provider) => {
      called.push(provider.name);
      return `${provider.name} image`;
    },
    describe,
  );
  assert.equal(result, 'first image');
  assert.equal(providerIndex, 0);
  assert.deepEqual(called, ['first']);
});

test('runChain calls the second provider when the first fails', async () => {
  const called = [];
  const { result, providerIndex } = await runChain(
    providers,
    0,
    async (provider) => {
      called.push(provider.name);
      if (provider.name === 'first') throw failure('busy');
      return `${provider.name} image`;
    },
    describe,
  );
  assert.equal(result, 'second image');
  assert.equal(providerIndex, 1);
  assert.deepEqual(called, ['first', 'second']);
});

test('runChain starts with the provider that worked last time, then loops to the others', async () => {
  const called = [];
  const { providerIndex } = await runChain(
    providers,
    2,
    async (provider) => {
      called.push(provider.name);
      if (provider.name !== 'second') throw failure('down');
      return 'ok';
    },
    describe,
  );
  assert.deepEqual(called, ['third', 'first', 'second']);
  assert.equal(providerIndex, 1);
});

test('runChain throws a ChainError listing every failure when all providers fail', async () => {
  await assert.rejects(
    runChain(
      providers,
      0,
      async (provider) => {
        throw failure(`${provider.name} is down`);
      },
      describe,
    ),
    (error) => {
      assert.ok(error instanceof ChainError);
      assert.deepEqual(
        error.failures.map((item) => item.provider),
        ['first', 'second', 'third'],
      );
      assert.equal(error.retryAfterSec, null);
      assert.equal(error.isOffline, false);
      return true;
    },
  );
});

test('ChainError keeps the shortest wait any provider asked for', async () => {
  const waits = { first: 45, second: null, third: 20 };
  await assert.rejects(
    runChain(
      providers,
      0,
      async (provider) => {
        throw failure('busy', { retryAfterSec: waits[provider.name] });
      },
      describe,
    ),
    (error) => error.retryAfterSec === 20,
  );
});

test('ChainError is offline only when no provider could be reached', () => {
  const offline = { message: 'no network', retryAfterSec: null, isOffline: true };
  const refused = { message: 'busy', retryAfterSec: 45, isOffline: false };
  assert.equal(new ChainError([{ providerId: 'a', provider: 'a', ...offline }, { providerId: 'b', provider: 'b', ...offline }]).isOffline, true);
  assert.equal(new ChainError([{ providerId: 'a', provider: 'a', ...offline }, { providerId: 'b', provider: 'b', ...refused }]).isOffline, false);
});

const ais = [{ id: 'pollinations' }, { id: 'flux' }, { id: 'horde' }, { id: 'chatgpt' }];
const ids = (list) => list.map((item) => item.id);

test('orderByIds follows the saved order', () => {
  assert.deepEqual(ids(orderByIds(ais, ['chatgpt', 'horde', 'flux', 'pollinations'])), ['chatgpt', 'horde', 'flux', 'pollinations']);
});

test('orderByIds keeps the default order when nothing is saved', () => {
  assert.deepEqual(ids(orderByIds(ais, [])), ['pollinations', 'flux', 'horde', 'chatgpt']);
});

test('orderByIds puts AIs added later after the saved ones, and ignores AIs that are gone', () => {
  assert.deepEqual(ids(orderByIds(ais, ['horde', 'old-ai', 'pollinations'])), ['horde', 'pollinations', 'flux', 'chatgpt']);
});

test('moveItem moves an item one place up or down', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c']);
});

test('moveItem leaves the list unchanged at the ends', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c']);
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 1), ['a', 'b', 'c']);
});

test('moveAmongShown swaps with the next shown item and leaves hidden ones in place', () => {
  const isShown = (item) => !item.startsWith('hidden');
  assert.deepEqual(moveAmongShown(['a', 'hidden1', 'b', 'c'], isShown, 1, -1), ['b', 'hidden1', 'a', 'c']);
  assert.deepEqual(moveAmongShown(['a', 'hidden1', 'b', 'c'], isShown, 0, 1), ['b', 'hidden1', 'a', 'c']);
});

test('moveAmongShown leaves the list unchanged at the ends of the shown items', () => {
  const isShown = (item) => !item.startsWith('hidden');
  assert.deepEqual(moveAmongShown(['a', 'b', 'hidden1'], isShown, 1, 1), ['a', 'b', 'hidden1']);
});

test('fitSize keeps a size that already fits and sits on the grid', () => {
  assert.deepEqual(fitSize({ width: 512, height: 512 }, 576, 64), { width: 512, height: 512 });
});

test('fitSize shrinks a square image to the cap, on the grid', () => {
  assert.deepEqual(fitSize({ width: 768, height: 768 }, 576, 64), { width: 576, height: 576 });
});

test('fitSize keeps a tall cover tall', () => {
  assert.deepEqual(fitSize({ width: 640, height: 940 }, 576, 64), { width: 384, height: 576 });
});

test('fitSize never goes under one grid step', () => {
  assert.deepEqual(fitSize({ width: 10, height: 2000 }, 576, 64), { width: 64, height: 576 });
});

test('runChain returns the failures of the providers tried before the one that worked', async () => {
  const { result, failures } = await runChain(
    providers,
    0,
    async (provider) => {
      if (provider.name !== 'third') throw failure(`${provider.name} is busy`, { retryAfterSec: 30 });
      return 'ok';
    },
    describe,
  );
  assert.equal(result, 'ok');
  assert.deepEqual(
    failures.map((item) => [item.providerId, item.message, item.retryAfterSec]),
    [
      ['first', 'first is busy', 30],
      ['second', 'second is busy', 30],
    ],
  );
});

test('runChain returns no failures when the first provider works', async () => {
  const { failures } = await runChain(providers, 0, async () => 'ok', describe);
  assert.deepEqual(failures, []);
});

test('skippedSummary names each skipped AI with its reason, in lower case and without the final period', () => {
  const failures = [
    { providerId: 'flux', provider: 'FLUX.1 schnell', message: 'Its free allowance is used up for now.', retryAfterSec: 600, isOffline: false },
    { providerId: 'z', provider: 'Z-Image Turbo', message: 'It could not paint this image.', retryAfterSec: null, isOffline: false },
  ];
  assert.equal(skippedSummary(failures), 'FLUX.1 schnell: its free allowance is used up for now · Z-Image Turbo: it could not paint this image');
  assert.equal(skippedSummary([]), '');
});

test('skippedSummary adds what the AI itself answered, when it said something', () => {
  const failures = [
    {
      providerId: 'gemini',
      provider: 'Gemini',
      message: 'Your account cannot pay for images yet: add credit or turn on billing for this key.',
      retryAfterSec: null,
      isOffline: false,
      aiAnswer: '429 Rate limit exceeded for model gemini-nano-banana-2.1 (limit: 0 requests per day on Free Tier).',
    },
  ];
  assert.equal(
    skippedSummary(failures),
    'Gemini: your account cannot pay for images yet: add credit or turn on billing for this key (it answered: "429 Rate limit exceeded for model gemini-nano-banana-2.1 (limit: 0 requests per day on Free Tier).")',
  );
});

test('shortAnswer keeps an AI answer on one line and cuts a long one', () => {
  assert.equal(shortAnswer('  400\n  Bad   request '), '400 Bad request');
  const long = shortAnswer('x'.repeat(500));
  assert.equal(long.length, 160);
  assert.ok(long.endsWith('…'));
});
