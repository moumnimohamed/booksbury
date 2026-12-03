import assert from 'node:assert/strict';
import { test } from 'node:test';

import { byShape, findImageBlock, hasCode, imageExtensionOf, isHttpsOn, isKeyRefusal, isQuotaExhausted, messageOf } from '../src/utils/connectedAiAnswer.ts';

test('isQuotaExhausted recognises a 429 that means billing is off, not busy', () => {
  // The two texts Google sent in December 2026 to a key without billing.
  assert.equal(
    isQuotaExhausted('Rate limit exceeded for model gemini-nano-banana-2.1 (limit: 0 requests per day on Free Tier). Please upgrade your tier at https://ai.dev/rate-limit.'),
    true,
  );
  assert.equal(isQuotaExhausted('You exceeded your current quota, please check your plan and billing details.'), true);
  assert.equal(isQuotaExhausted('Too many requests, slow down.'), false);
  assert.equal(isQuotaExhausted(undefined), false);
});

test('byShape picks the tall value only when the size is taller than wide', () => {
  assert.equal(byShape({ width: 768, height: 1152 }, 'square', 'tall'), 'tall');
  assert.equal(byShape({ width: 1024, height: 1024 }, 'square', 'tall'), 'square');
  assert.equal(byShape({ width: 1536, height: 1024 }, 'square', 'tall'), 'square');
});

test('messageOf reads the message wherever the company puts it', () => {
  assert.equal(messageOf({ error: { code: 'x', message: 'nested' } }), 'nested');
  assert.equal(messageOf([{ error: { code: 400, message: 'in an array' } }]), 'in an array');
  assert.equal(messageOf({ code: 'invalid-argument', error: 'as a string' }), 'as a string');
  assert.equal(messageOf({ code: 'InvalidApiKey', message: 'top level' }), 'top level');
  assert.equal(messageOf({ code: '999', msg: 'fotor style' }), 'fotor style');
  assert.equal(messageOf({ detail: 'Invalid API key format' }), 'Invalid API key format');
  assert.equal(messageOf({ errors: ['first of a list'] }), 'first of a list');
  assert.equal(messageOf({}), undefined);
  assert.equal(messageOf('not json'), undefined);
});

test('hasCode finds a billing code at the top level or under error, in any case', () => {
  assert.equal(hasCode({ code: 'Arrearage', message: 'm' }, ['Arrearage']), true);
  assert.equal(hasCode({ error: { code: 'AccountOverdueError' } }, ['AccountOverdueError']), true);
  assert.equal(hasCode([{ error: { status: 'FAILED_PRECONDITION' } }], ['failed_precondition']), true);
  assert.equal(hasCode({ code: 'not_enough_credits' }, ['not_enough_credits']), true);
  assert.equal(hasCode({ code: 'Throttling.RateQuota' }, ['Arrearage']), false);
  assert.equal(hasCode(undefined, ['Arrearage']), false);
});

test('isKeyRefusal recognises the bad-key texts of the APIs that do not answer 401', () => {
  for (const text of [
    'API key not valid. Please pass a valid API key.',
    'Incorrect API key provided. You can obtain an API key from https://console.x.ai.',
    'Invalid API key format',
    'Invalid API-key provided.',
    'Not authenticated',
    'API_KEY_INVALID',
  ]) {
    assert.equal(isKeyRefusal(text), true, text);
  }
});

test('isKeyRefusal ignores errors that are not about the key', () => {
  assert.equal(isKeyRefusal('Please pass a valid API key.'), false);
  assert.equal(isKeyRefusal('prompt is required'), false);
  assert.equal(isKeyRefusal(undefined), false);
});

test('findImageBlock finds the first image block deep in the answer', () => {
  const answer = { id: 'x', steps: [{ content: [{ type: 'text', text: 'hi' }, { type: 'image', data: 'AAAA', mime_type: 'image/jpeg' }] }] };
  assert.deepEqual(findImageBlock(answer), { data: 'AAAA', mimeType: 'image/jpeg' });
});

test('findImageBlock prefers a top-level output_image and reads outputs too', () => {
  assert.deepEqual(findImageBlock({ output_image: { data: 'TOP', mime_type: 'image/png' } }), { data: 'TOP', mimeType: 'image/png' });
  assert.deepEqual(findImageBlock({ outputs: [{ type: 'image', data: 'OUT' }] }), { data: 'OUT', mimeType: undefined });
});

test('findImageBlock returns undefined when there is no image', () => {
  assert.equal(findImageBlock({ steps: [{ content: [{ type: 'image', uri: 'no data' }] }] }), undefined);
  assert.equal(findImageBlock(null), undefined);
});

test('imageExtensionOf reads PNG, WebP and JPEG from the first bytes', () => {
  const bytes = (...values) => new Uint8Array(values).buffer;
  assert.equal(imageExtensionOf(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a)), 'png');
  assert.equal(imageExtensionOf(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50)), 'webp');
  assert.equal(imageExtensionOf(bytes(0xff, 0xd8, 0xff, 0xe0)), 'jpg');
  assert.equal(imageExtensionOf(bytes()), 'jpg');
});

test('isHttpsOn accepts the domain and its subdomains over https only', () => {
  assert.equal(isHttpsOn('https://api.bfl.ai/v1/get_result?id=1', 'bfl.ai'), true);
  assert.equal(isHttpsOn('https://api.us1.bfl.ai/v1/get_result?id=1', 'bfl.ai'), true);
  assert.equal(isHttpsOn('https://bfl.ai', 'bfl.ai'), true);
  assert.equal(isHttpsOn('http://api.bfl.ai/v1', 'bfl.ai'), false);
  assert.equal(isHttpsOn('https://evilbfl.ai/v1', 'bfl.ai'), false);
  assert.equal(isHttpsOn('https://bfl.ai.evil.com/v1', 'bfl.ai'), false);
  assert.equal(isHttpsOn('https://user@evil.com/bfl.ai', 'bfl.ai'), false);
});
