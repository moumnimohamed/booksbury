import assert from 'node:assert/strict';
import test from 'node:test';
import { occurrenceAt } from '../src/schedule.js';

test('weekly reminder fires once in its local scheduled window', () => {
  const settings = { timezone: 'Africa/Casablanca', reminderWeekday: 1, reminderTime: '19:00' };
  assert.equal(occurrenceAt(Date.parse('2026-12-21T18:37:00Z'), settings), '2026-12-21_19:00');
  assert.equal(occurrenceAt(Date.parse('2026-12-21T17:50:00Z'), settings), null);
  assert.equal(occurrenceAt(Date.parse('2026-12-21T19:30:00Z'), settings), null);
});

test('reminder just before midnight is still due after midnight', () => {
  const settings = { timezone: 'UTC', reminderWeekday: 1, reminderTime: '23:50' };
  assert.equal(occurrenceAt(Date.parse('2026-12-22T00:35:00Z'), settings), '2026-12-21_23:50');
});
