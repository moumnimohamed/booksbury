import assert from 'node:assert/strict';
import { test } from 'node:test';

import { spokenTime } from '../src/utils/spokenTime.ts';

test('spokenTime says minutes and seconds in words', () => {
  assert.equal(spokenTime(75), '1 minute 15 seconds');
});

test('spokenTime adds hours and uses the singular for one', () => {
  assert.equal(spokenTime(3930), '1 hour 5 minutes 30 seconds');
  assert.equal(spokenTime(3661), '1 hour 1 minute 1 second');
});

test('spokenTime leaves out the parts that are zero', () => {
  assert.equal(spokenTime(3600), '1 hour');
  assert.equal(spokenTime(120), '2 minutes');
});

test('spokenTime says "0 seconds" for nothing, a negative or a missing value', () => {
  assert.equal(spokenTime(0), '0 seconds');
  assert.equal(spokenTime(-4), '0 seconds');
  assert.equal(spokenTime(Number.NaN), '0 seconds');
});

test('spokenTime drops fractions of a second', () => {
  assert.equal(spokenTime(59.9), '59 seconds');
});
