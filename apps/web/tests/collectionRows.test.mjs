import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCollectionRows } from '../src/lib/collectionRows.ts';

test('requests only the selected collection, with a cursor for later pages', async () => {
  const calls = [];
  const rows = Array.from({ length: 125 }, (_, i) => ({ $id: `card-${i}`, collectionId: 'english' }));
  const result = await readCollectionRows('english', 'default', async (queries) => {
    const parsed = queries.map((query) => JSON.parse(query));
    calls.push(parsed);
    assert.deepEqual(parsed[0], { method: 'equal', attribute: 'collectionId', values: ['english'] });
    const cursor = parsed.find((query) => query.method === 'cursorAfter')?.values?.[0];
    const start = cursor ? rows.findIndex((row) => row.$id === cursor) + 1 : 0;
    return { rows: rows.slice(start, start + 100) };
  });
  assert.equal(result.length, 125);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].find((query) => query.method === 'cursorAfter')?.values?.[0], 'card-99');
});

test('Default requests unassigned legacy cards', async () => {
  const result = await readCollectionRows('default', 'default', async (queries) => {
    assert.deepEqual(JSON.parse(queries[0]), { method: 'isNull', attribute: 'collectionId' });
    return { rows: [{ $id: 'old-card' }] };
  });
  assert.deepEqual(result, [{ $id: 'old-card' }]);
});
