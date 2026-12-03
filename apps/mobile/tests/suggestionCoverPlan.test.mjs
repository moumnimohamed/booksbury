import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coveredCount, planSuggestionCovers, sharedCoverRowId, sharedCoverUrl } from '../src/utils/suggestionCoverPlan.ts';

const shared = (fileId) => ({ url: `https://cdn/${fileId}`, fileName: null, seed: 1, remoteFileId: fileId });
const local = (fileName, remoteFileId) => ({ url: 'https://ai/x.jpg', fileName, seed: 2, ...(remoteFileId && { remoteFileId }) });

test('sharedCoverRowId makes a valid Appwrite id from any YouTube id', () => {
  assert.equal(sharedCoverRowId('-abc_DEF123'), 'v_-abc_DEF123');
  assert.match(sharedCoverRowId('_x'), /^[a-zA-Z0-9]/);
});

test('sharedCoverUrl points at the public file view of the project', () => {
  assert.equal(
    sharedCoverUrl('https://nyc.cloud.appwrite.io/v1/', 'p1', 'suggestion-covers', 'f9'),
    'https://nyc.cloud.appwrite.io/v1/storage/buckets/suggestion-covers/files/f9/view?project=p1',
  );
});

test('planSuggestionCovers adopts shared covers, shares local ones and paints the rest', () => {
  const plan = planSuggestionCovers(['a', 'b', 'c', 'd'], { b: local('b.jpg'), c: local('c.jpg', 'f-c') }, { a: shared('f-a'), c: shared('f-c') });
  assert.deepEqual(Object.keys(plan.toAdopt), ['a']);
  assert.deepEqual(plan.toShare, ['b']);
  assert.deepEqual(plan.toPaint, ['d']);
});

test('planSuggestionCovers replaces a local cover nobody shared when another phone shared one first', () => {
  const plan = planSuggestionCovers(['a'], { a: local('a.jpg') }, { a: shared('f-a') });
  assert.equal(plan.toAdopt.a.remoteFileId, 'f-a');
  assert.deepEqual(plan.toShare, []);
});

test('planSuggestionCovers paints nothing once every suggestion has a cover', () => {
  const plan = planSuggestionCovers(['a', 'a', 'b'], { a: shared('f-a'), b: shared('f-b') }, { a: shared('f-a'), b: shared('f-b') });
  assert.deepEqual(plan, { toAdopt: {}, toShare: [], toPaint: [] });
});

test('coveredCount counts each suggestion once', () => {
  assert.equal(coveredCount(['a', 'b', 'a', 'c'], { a: shared('1'), c: shared('2') }), 2);
});
