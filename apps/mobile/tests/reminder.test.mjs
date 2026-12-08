import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatTime, parseTime, reminderLabel, reminderMessage, toExpoWeekday, weekdayOptions } from '../src/utils/reminder.ts';
import { translatorFor } from './helpers/translator.mjs';

const t = translatorFor('en');

test("toExpoWeekday turns Monday = 1 into Expo's Monday = 2, and Sunday = 7 into 1", () => {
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

test('weekdayOptions lists the week from Monday, named in the app language', () => {
  const english = weekdayOptions('en');
  assert.deepEqual(english[0], { weekday: 1, short: 'Mon', long: 'Monday' });
  assert.deepEqual(english[6], { weekday: 7, short: 'Sun', long: 'Sunday' });
  assert.deepEqual(
    weekdayOptions('fr').map((day) => day.long),
    ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'],
  );
  assert.equal(weekdayOptions('ar')[6].long, 'الأحد');
});

test('reminderLabel gives the short day and the time', () => {
  assert.equal(reminderLabel(7, '19:00', 'en'), 'Sun 19:00');
  assert.equal(reminderLabel(1, '8:30', 'en'), 'Mon 08:30');
  assert.equal(reminderLabel(1, '8:30', 'fr'), 'lun. 08:30');
});

test('reminderLabel shows an unknown weekday as Sunday', () => {
  assert.equal(reminderLabel(0, '19:00', 'en'), 'Sun 19:00');
});

test('reminderMessage counts the words, and sends nothing when there is nothing to review', () => {
  assert.equal(reminderMessage(t, 0), null);
  assert.equal(reminderMessage(t, 1).title, 'Weekly review');
  assert.equal(reminderMessage(t, 1).body, 'You have 1 word to review. Yalla!');
  assert.equal(reminderMessage(t, 12).body, 'You have 12 words to review. Yalla!');
});

test('reminderMessage calls the learner by name when it is known', () => {
  assert.equal(reminderMessage(t, 3, 'Sara').body, 'Yalla Sara, you have 3 words to review.');
  assert.equal(reminderMessage(t, 1, 'Sara').body, 'Yalla Sara, you have 1 word to review.');
  assert.equal(reminderMessage(t, 0, 'Sara'), null);
});

test('reminderMessage is written in the language of the translator', () => {
  const french = translatorFor('fr');
  assert.equal(reminderMessage(french, 1).body, 'Tu as 1 mot à réviser. Yalla !');
  assert.equal(reminderMessage(french, 3, 'Sara').body, 'Yalla Sara, tu as 3 mots à réviser.');
  assert.equal(reminderMessage(french, 3).title, 'Révision de la semaine');
});

test('reminderMessage uses the Arabic plural forms', () => {
  const arabic = translatorFor('ar');
  assert.equal(reminderMessage(arabic, 1).body, 'لديك كلمة واحدة للمراجعة. يلا!');
  assert.equal(reminderMessage(arabic, 2).body, 'لديك كلمتان للمراجعة. يلا!');
  assert.equal(reminderMessage(arabic, 5).body, 'لديك 5 كلمات للمراجعة. يلا!');
  assert.equal(reminderMessage(arabic, 12, 'سارة').body, 'يلا سارة، لديك 12 كلمة للمراجعة.');
});
