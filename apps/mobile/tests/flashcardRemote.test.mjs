import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyRemoteChange, cardsMissingImage, cardsToUpload, fromRemote, parseTranslations, toRemote } from '../src/utils/flashcardRemote.ts';

const NOW = 1_800_000_000_000;

const card = (overrides = {}) => ({
  id: 'card_1',
  bookId: 'yt_abc',
  bookTitle: 'Moby Dick',
  text: 'Call me Ishmael.',
  startSec: 12,
  endSec: 15,
  image: null,
  createdAt: 1000,
  ...overrides,
});

test('toRemote fills every column Appwrite expects, with null for what is missing', () => {
  assert.deepEqual(toRemote(card(), NOW), {
    text: 'Call me Ishmael.',
    translations: '{}',
    bookId: 'yt_abc',
    bookTitle: 'Moby Dick',
    startSec: 12,
    endSec: 15,
    sourceUrl: null,
    sourceTitle: null,
    origin: 'reader',
    imageFileId: null,
    imageProvider: null,
    imageSeed: null,
    intervalDays: null,
    dueAt: null,
    reviewedAt: null,
    createdAt: 1000,
    updatedAt: NOW,
  });
});

test('toRemote marks a card without a book as made in the form', () => {
  assert.equal(toRemote(card({ bookId: '' }), NOW).origin, 'form');
  assert.equal(toRemote(card({ origin: 'extension' }), NOW).origin, 'extension');
});

test('toRemote stores the translations as a JSON string', () => {
  assert.equal(toRemote(card({ translations: { fr: 'Appelez-moi Ismaël.' } }), NOW).translations, '{"fr":"Appelez-moi Ismaël."}');
});

test('collection membership round-trips and an explicit null moves a card back to Default', () => {
  const source = card({ collectionId: 'french', translations: { fr: 'bonjour' }, image: { remoteFileId: 'photo', seed: 8 } });
  const row = toRemote(source, NOW);
  assert.equal(row.collectionId, 'french');
  const moved = toRemote({ ...fromRemote(source.id, row), collectionId: null }, NOW);
  assert.deepEqual(moved, { ...row, collectionId: null });
  assert.equal(fromRemote(source.id, moved).collectionId, undefined);
  assert.ok(!('collectionId' in toRemote(card(), NOW)));
});

test('toRemote sends a picture only once it is uploaded', () => {
  const local = { url: 'https://ai.example/x.jpg', fileName: 'card_1_5.jpg', seed: 5, provider: 'AI Horde' };
  const notUploaded = toRemote(card({ image: local }), NOW);
  assert.equal(notUploaded.imageFileId, null);
  assert.equal(notUploaded.imageSeed, null);
  const uploaded = toRemote(card({ image: { ...local, remoteFileId: 'file_9' } }), NOW);
  assert.equal(uploaded.imageFileId, 'file_9');
  assert.equal(uploaded.imageProvider, 'AI Horde');
  assert.equal(uploaded.imageSeed, 5);
});

test('parseTranslations keeps only text values and survives broken JSON', () => {
  assert.deepEqual(parseTranslations('{"fr":"chat","n":3}'), { fr: 'chat' });
  assert.deepEqual(parseTranslations('not json'), {});
  assert.deepEqual(parseTranslations('[1,2]'), {});
  assert.deepEqual(parseTranslations(null), {});
});

test('fromRemote reads a card from the Chrome extension, using the page title as its source', () => {
  const remote = {
    text: 'serendipity',
    translations: '{}',
    bookId: '',
    bookTitle: '',
    sourceUrl: 'https://example.com/post',
    sourceTitle: 'A blog post',
    origin: 'extension',
    imageFileId: null,
    imageProvider: null,
    imageSeed: null,
    intervalDays: null,
    dueAt: null,
    reviewedAt: null,
    createdAt: 5,
    updatedAt: 6,
  };
  const result = fromRemote('web_1', remote);
  assert.equal(result.id, 'web_1');
  assert.equal(result.bookTitle, 'A blog post');
  assert.equal(result.sourceUrl, 'https://example.com/post');
  assert.equal(result.origin, 'extension');
  assert.equal(result.dueAt, undefined);
  assert.equal(result.image, null);
});

test('fromRemote keeps the local picture file when the picture did not change', () => {
  const previous = card({ image: { url: 'file:///p.jpg', fileName: 'p.jpg', seed: 3, remoteFileId: 'file_1' } });
  const remote = toRemote(previous, NOW);
  assert.equal(fromRemote('card_1', remote, previous).image.fileName, 'p.jpg');
  const changed = { ...remote, imageFileId: 'file_2' };
  const result = fromRemote('card_1', changed, previous).image;
  assert.equal(result.fileName, null);
  assert.equal(result.remoteFileId, 'file_2');
});

test('a card survives the round trip through Appwrite', () => {
  const original = card({ translations: { fr: 'Appelez-moi Ismaël.' }, intervalDays: 3, dueAt: 99, reviewedAt: 50, origin: 'reader' });
  const back = fromRemote(original.id, toRemote(original, NOW), original);
  assert.deepEqual({ ...back, updatedAt: undefined, sourceUrl: undefined, sourceTitle: undefined }, { ...original, updatedAt: undefined, sourceUrl: undefined, sourceTitle: undefined });
});

test('cardsToUpload keeps the phone cards the account does not have, and skips empty ones', () => {
  const local = [card({ id: 'a' }), card({ id: 'b' }), card({ id: 'c', text: '   ' })];
  assert.deepEqual(
    cardsToUpload(local, new Set(['b'])).map((item) => item.id),
    ['a'],
  );
});

test('cardsMissingImage lists the cards whose uploaded picture is not on the phone', () => {
  const cards = [
    card({ id: 'a', image: { url: '', fileName: null, seed: 0, remoteFileId: 'f1' } }),
    card({ id: 'b', image: { url: '', fileName: 'b.jpg', seed: 0, remoteFileId: 'f2' } }),
    card({ id: 'c', image: { url: 'x', fileName: 'c.jpg', seed: 0 } }),
    card({ id: 'd' }),
  ];
  assert.deepEqual(
    cardsMissingImage(cards).map((item) => item.id),
    ['a'],
  );
});

test('applyRemoteChange adds, replaces and removes a card, newest first', () => {
  const list = [card({ id: 'b', createdAt: 20 }), card({ id: 'a', createdAt: 10 })];
  assert.deepEqual(
    applyRemoteChange(list, card({ id: 'c', createdAt: 30 }), false).map((item) => item.id),
    ['c', 'b', 'a'],
  );
  assert.equal(applyRemoteChange(list, card({ id: 'a', createdAt: 10, text: 'new' }), false)[1].text, 'new');
  assert.deepEqual(
    applyRemoteChange(list, card({ id: 'b' }), true).map((item) => item.id),
    ['a'],
  );
});
