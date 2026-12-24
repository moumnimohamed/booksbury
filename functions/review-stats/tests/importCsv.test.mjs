import assert from 'node:assert/strict';
import test from 'node:test';
import { importCsvBatch, validCsvBatch } from '../src/importCsv.js';

const card = (id) => ({ id, text: 'hello', translation: 'مرحبا', bookTitle: '', createdAt: 1 });

test('accepts bounded arrays of valid private flashcards', () => {
  assert.equal(validCsvBatch({ language: 'ar', collectionId: null, cards: Array.from({ length: 40 }, (_, i) => card(`c_${i}`)) }), true);
  assert.equal(validCsvBatch({ language: 'ar', cards: Array.from({ length: 41 }, (_, i) => card(`c_${i}`)) }), false);
  assert.equal(validCsvBatch({ language: 'ar', cards: [card('same'), card('same')] }), false);
  assert.equal(validCsvBatch({ language: 'ar', cards: [{ ...card('x'), id: '../x' }] }), false);
});

test('refuses a batch without an authenticated Appwrite execution', async () => {
  const result = await importCsvBatch({ bodyJson: { language: 'ar', cards: [card('one')] }, headers: {} }, {});
  assert.equal(result.status, 401);
  assert.deepEqual(result.body.savedIds, []);
});
