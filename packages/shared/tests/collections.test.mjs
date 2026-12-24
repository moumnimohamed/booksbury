import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COLLECTION_ID, cardsInCollection, collectionChoices, collectionCounts, cleanCollectionName, nameTaken, readCollections,
} from '../src/collections.ts';
import { CsvError, csvTranslationLanguage, importCards, parseCardCsv, planImport, MAX_CSV_CARDS } from '../src/cardCsv.ts';

test('legacy and unassigned rows are in Default without changing any saved fields', () => {
  const rows = [
    Object.freeze({ id: 'old', origin: 'reader', translations: { fr: 'chat' }, imageFileId: 'photo' }),
    { id: 'web_1', origin: 'extension', collectionId: null },
    { id: 'manual', collectionId: 'group' },
  ];
  assert.deepEqual(cardsInCollection(rows, DEFAULT_COLLECTION_ID), rows.slice(0, 2));
  assert.deepEqual(cardsInCollection(rows, 'group'), [rows[2]]);
  assert.deepEqual([...collectionCounts(rows)], [['default', 2], ['group', 1]]);
  assert.equal(cardsInCollection(rows, 'default')[0], rows[0]);
});

test('Default is first, empty collections remain selectable, names are trimmed and compared without case', () => {
  const choices = collectionChoices([{ name: 'My French', id: 'fr', createdAt: 2 }], 'Par défaut');
  assert.equal(choices[0].id, DEFAULT_COLLECTION_ID);
  assert.equal(cleanCollectionName('  My   French '), 'My French');
  assert.equal(nameTaken(choices, ' MY   french'), true);
  assert.equal(nameTaken(choices, 'default'), true);
  assert.equal(nameTaken(choices, 'Par défaut'), true);
  assert.equal(nameTaken(choices, 'Spanish'), false);
});

test('loads collections beyond the first Appwrite page', async () => {
  const collections = await readCollections(async (limit, cursor) => {
    if (cursor) {
      assert.equal(cursor, 'id99');
      return { rows: [{ $id: 'extra', name: 'Last', createdAt: 200 }] };
    }
    return { rows: Array.from({ length: limit }, (_, i) => ({ $id: 'id' + i, name: 'Group ' + i, createdAt: i })) };
  });
  assert.equal(collections.length, 101);
  assert.equal(collections.at(-1).id, 'extra');
});

test('parses UTF-8 BOM, quotes, embedded separators, newlines and escaped quotes', () => {
  const csv = '\uFEFFText,Translation\r\n"Hello, ""Sam""","Bonjour, Sam"\r\n"First\r\nSecond",مرحبا\r\n';
  assert.deepEqual(parseCardCsv(csv), [
    { text: 'Hello, "Sam"', translation: 'Bonjour, Sam' },
    { text: 'First\r\nSecond', translation: 'مرحبا' },
  ]);
});

test('handles semicolon exports, headers, no headers, blank lines and optional translations', () => {
  const row = { text: 'cat', translation: 'chat' };
  assert.deepEqual(parseCardCsv('FRONT;Back\n\n cat ; chat '), [row]);
  assert.deepEqual(parseCardCsv('cat,chat\nhello,'), [row, { text: 'hello', translation: '' }]);
  assert.deepEqual(parseCardCsv('term\tdefinition\ncat\tchat'), [row]);
});

test('previews front/back from a four-column English–Arabic export and permits 1,250 cards', () => {
  const input = 'front,back,sentence,words\n' + 'Hello,مرحبا,Hello there,hello | there\n'.repeat(1250);
  const cards = parseCardCsv(input);
  assert.equal(cards.length, 1250);
  assert.deepEqual(cards[0], { text: 'Hello', translation: 'مرحبا' });
  assert.equal(csvTranslationLanguage(cards, 'fr'), 'ar');
  assert.equal(csvTranslationLanguage([{ text: 'Hello', translation: 'Bonjour' }], 'fr'), 'fr');
  assert.deepEqual(parseCardCsv('words,back,front,sentence\ncat,قط,Cat,The cat'), [{ text: 'Cat', translation: 'قط' }]);
});

test('rejects malformed, empty and oversized data before any import', () => {
  for (const [input, issue] of [
    ['', 'empty'], ['front,back', 'empty'], ['a,b\n,empty', 'missing'], ['a,b,c', 'format'],
    ['"unclosed,b', 'format'], ['a'.repeat(2001) + ',b', 'length'],
    ['a,b\n'.repeat(MAX_CSV_CARDS + 1), 'limit'],
  ]) assert.throws(() => parseCardCsv(input), (error) => error instanceof CsvError && error.issue === issue);
});

test('skips duplicates within the target and the file, retains different answers and resumes after a partial save', async () => {
  const rows = parseCardCsv('one,un\none,un\ntwo,deux\ntwo,deuxième\nthree,trois');
  const { fresh, skipped } = planImport(rows, [rows[0]]);
  assert.equal(skipped, 2);
  assert.equal(fresh.length, 3);
  const progress = [];
  const result = await importCards(fresh, async (row) => {
    if (row.translation === 'deuxième') throw new Error('offline');
    return row;
  }, (count) => progress.push(count), { intervalMs: 0 });
  assert.deepEqual(progress, [1]);
  assert.equal(result.error.message, 'offline');
  assert.deepEqual(planImport(rows, [rows[0], ...result.saved]).fresh, rows.slice(3));
});

test('waits and retries Appwrite 429 for the same card without resetting progress', async () => {
  const rows = [{ text: 'one', translation: 'واحد' }, { text: 'two', translation: 'اثنان' }];
  const attempts = [];
  const progress = [];
  const waits = [];
  const result = await importCards(rows, async (row) => {
    attempts.push(row);
    if (row === rows[1] && attempts.filter((item) => item === row).length === 1) throw { code: 429 };
    return row;
  }, (count) => progress.push(count), { intervalMs: 0, rateLimitWaitMs: 0, onRateLimit: (seconds) => waits.push(seconds) });
  assert.equal(result.error, null);
  assert.deepEqual(result.saved, rows);
  assert.deepEqual(attempts, [rows[0], rows[1], rows[1]]);
  assert.deepEqual(progress, [1, 2]);
  assert.deepEqual(waits, [0]);
});
