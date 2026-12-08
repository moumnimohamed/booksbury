import assert from 'node:assert/strict';
import { test } from 'node:test';

import { APP_LANGUAGES, LANGUAGE_MARKS, changesDirection, isAppLanguage, isRtlLanguage, toAppLanguage } from '../src/utils/appLanguage.ts';

test('toAppLanguage keeps the languages the app has, with or without a region', () => {
  assert.equal(toAppLanguage('fr'), 'fr');
  assert.equal(toAppLanguage('ar-MA'), 'ar');
  assert.equal(toAppLanguage('EN_us'), 'en');
});

test('toAppLanguage falls back to English for a language the app does not have', () => {
  for (const code of ['de', 'es-ES', '', null, undefined]) {
    assert.equal(toAppLanguage(code), 'en');
  }
});

test('isAppLanguage accepts only the three app languages', () => {
  assert.equal(isAppLanguage('ar'), true);
  assert.equal(isAppLanguage('de'), false);
  assert.equal(isAppLanguage(undefined), false);
});

test('isRtlLanguage is true for Arabic only', () => {
  assert.deepEqual(
    APP_LANGUAGES.filter((language) => isRtlLanguage(language)),
    ['ar'],
  );
});

test('changesDirection is true only when one of the two languages is Arabic', () => {
  assert.equal(changesDirection('en', 'fr'), false);
  assert.equal(changesDirection('en', 'ar'), true);
  assert.equal(changesDirection('ar', 'fr'), true);
  assert.equal(changesDirection('ar', 'ar'), false);
});

test('LANGUAGE_MARKS gives every language a badge and its own name', () => {
  for (const language of APP_LANGUAGES) {
    assert.ok(LANGUAGE_MARKS[language].badge.length > 0);
    assert.ok(LANGUAGE_MARKS[language].name.length > 0);
  }
});
