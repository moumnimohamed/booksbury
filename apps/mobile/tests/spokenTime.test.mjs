import assert from 'node:assert/strict';
import { test } from 'node:test';

import { spokenTime } from '../src/utils/spokenTime.ts';

import { translatorFor } from './helpers/translator.mjs';

const t = translatorFor('en');

test('spokenTime says minutes and seconds in words', () => {
  assert.equal(spokenTime(75, t), '1 minute 15 seconds');
});

test('spokenTime adds hours and uses the singular for one', () => {
  assert.equal(spokenTime(3930, t), '1 hour 5 minutes 30 seconds');
  assert.equal(spokenTime(3661, t), '1 hour 1 minute 1 second');
});

test('spokenTime leaves out the parts that are zero', () => {
  assert.equal(spokenTime(3600, t), '1 hour');
  assert.equal(spokenTime(120, t), '2 minutes');
});

test('spokenTime says "0 seconds" for nothing, a negative or a missing value', () => {
  assert.equal(spokenTime(0, t), '0 seconds');
  assert.equal(spokenTime(-4, t), '0 seconds');
  assert.equal(spokenTime(Number.NaN, t), '0 seconds');
});

test('spokenTime drops fractions of a second', () => {
  assert.equal(spokenTime(59.9, t), '59 seconds');
});

test('spokenTime speaks French, where zero is singular', () => {
  const french = translatorFor('fr');

  assert.equal(spokenTime(3930, french), '1 heure 5 minutes 30 secondes');
  assert.equal(spokenTime(0, french), '0 seconde');
});

test('spokenTime uses the Arabic plural forms', () => {
  const arabic = translatorFor('ar');

  assert.equal(spokenTime(3600 + 2 * 60 + 5, arabic), 'ساعة واحدة دقيقتان 5 ثوان');
  assert.equal(spokenTime(11 * 60, arabic), '11 دقيقة');
});
