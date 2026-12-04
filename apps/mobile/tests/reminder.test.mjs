import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatTime, parseTime, reminderLabel, reminderMessage, toExpoWeekday } from '../src/utils/reminder.ts';

test('toExpoWeekday turns Monday = 1 into Expo\'s Monday = 2, and Sunday = 7 into 1', () => {
  assert.equal(toExpoWeekday(1), 2);
  assert.equal(toExpoWeekday(6), 7);
  assert.equal(toExpoWeekday(7), 1);
});

test('parseTime reads HH:MM and falls back to 19:00 on anything else', () => {
  assert.deepEqual(parseTime('08:30'), { hour: 8, minute: 30 });
  assert.deepEqual(parseTime('7:05'), { hour: 7, minute: 5 });
  assert.deepEqual(parseTime('25:00'), { hour: 19, minute: 0 });
  assert.deepEqual(parseTime('soon'), { hour: 19, minute: 0 });
});

test('formatTime pads hours and minutes', () => {
  assert.equal(formatTime(7, 5), '07:05');
});

test('reminderLabel gives the short day and the time', () => {
  assert.equal(reminderLabel(7, '19:00'), 'Sun 19:00');
  assert.equal(reminderLabel(1, '8:30'), 'Mon 08:30');
});

test('reminderMessage counts the words, and sends nothing when there is nothing to review', () => {
  assert.equal(reminderMessage(0), null);
  assert.equal(reminderMessage(1).body, 'You have 1 word to review. Yalla!');
  assert.equal(reminderMessage(12).body, 'You have 12 words to review. Yalla!');
});

test('reminderMessage calls the learner by name when it is known', () => {
  assert.equal(reminderMessage(3, 'Sara').body, 'Yalla Sara, you have 3 words to review.');
  assert.equal(reminderMessage(1, 'Sara').body, 'Yalla Sara, you have 1 word to review.');
  assert.equal(reminderMessage(0, 'Sara'), null);
});
