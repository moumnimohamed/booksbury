import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, buildBuckets, fillTrend, firstStatsDay, periodRanges } from '../src/utils/statsSeries.ts';

// A Wednesday.
const TODAY = '2026-12-02';

const row = (day, becameKnown, toRememberAtEnd) => ({ day, becameKnown, toRememberAtEnd });

test('addDays crosses months and years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('periodRanges gives the last 7 days, today last, with weekday labels', () => {
  const week = periodRanges('week', TODAY);
  assert.equal(week.length, 7);
  assert.deepEqual(week[6], { start: TODAY, end: TODAY, label: 'Wed' });
  assert.equal(week[0].start, '2026-11-26');
});

test('periodRanges gives 5 weeks from Monday to Sunday, the current week last', () => {
  const month = periodRanges('month', TODAY);
  assert.equal(month.length, 5);
  assert.deepEqual(month[4], { start: '2026-11-30', end: '2026-12-06', label: '30 Nov' });
  assert.equal(month[0].start, '2026-11-02');
});

test('periodRanges gives 12 months, the current month last', () => {
  const year = periodRanges('year', TODAY);
  assert.equal(year.length, 12);
  assert.deepEqual(year[11], { start: '2026-12-01', end: '2026-12-31', label: 'Dec' });
  assert.deepEqual(year[0], { start: '2026-01-01', end: '2026-01-31', label: 'Jan' });
  assert.equal(firstStatsDay(TODAY), '2026-01-01');
});

test('buildBuckets adds up the words known in each bucket', () => {
  const rows = [row('2026-12-02', 2, 5), row('2026-11-30', 1, 7), row('2026-11-12', 4, 9)];
  const week = buildBuckets(rows, 'week', TODAY);
  assert.deepEqual(
    week.map((bucket) => bucket.becameKnown),
    [0, 0, 0, 0, 1, 0, 2],
  );
  const month = buildBuckets(rows, 'month', TODAY);
  assert.equal(month[4].becameKnown, 3);
  assert.equal(month[1].becameKnown, 4);
  const year = buildBuckets(rows, 'year', TODAY);
  assert.equal(year[10].becameKnown, 5);
  assert.equal(year[11].becameKnown, 2);
});

test('buildBuckets carries the words to remember over days without swipes', () => {
  const rows = [row('2026-11-20', 0, 9), row('2026-11-30', 1, 7)];
  const week = buildBuckets(rows, 'week', TODAY);
  // 26 to 29 Nov had no swipes: they keep the count of 20 Nov.
  assert.deepEqual(
    week.map((bucket) => bucket.toRemember),
    [9, 9, 9, 9, 7, 7, 7],
  );
});

test('buildBuckets leaves the count empty before the first swipe, and fillTrend fills it', () => {
  const week = buildBuckets([row('2026-12-01', 1, 4)], 'week', TODAY);
  assert.deepEqual(
    week.map((bucket) => bucket.toRemember),
    [null, null, null, null, null, 4, 4],
  );
  assert.deepEqual(
    fillTrend(
      week.map((bucket) => bucket.toRemember),
      6,
    ),
    [4, 4, 4, 4, 4, 4, 4],
  );
});

test('fillTrend stays at the current count when there is no data', () => {
  assert.deepEqual(fillTrend([null, null], 3), [3, 3]);
  assert.deepEqual(buildBuckets([], 'week', TODAY).every((bucket) => bucket.becameKnown === 0 && bucket.toRemember === null), true);
});
