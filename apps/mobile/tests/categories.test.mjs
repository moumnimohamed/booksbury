import assert from 'node:assert/strict';
import { test } from 'node:test';

import { genreByKey, genreKeysIn, genreLabelKey, genresFor, shelfGenreKeys } from '../src/constants/categories.ts';
import { ar } from '../src/i18n/locales/ar.ts';
import { en } from '../src/i18n/locales/en.ts';
import { fr } from '../src/i18n/locales/fr.ts';
import { APP_LANGUAGES } from '../src/utils/appLanguage.ts';

const ARABIC = /[؀-ۿ]/;

test('genresFor gives every language shelves with a way to find their books', () => {
  for (const language of APP_LANGUAGES) {
    const genres = genresFor(language);
    assert.ok(genres.length >= 8, `${language} has ${genres.length} genres`);
    assert.equal(new Set(genres.map((genre) => genre.key)).size, genres.length, `${language} has a genre twice`);
    for (const genre of genres) {
      assert.ok(genre.query || genre.famousTitles?.length || genre.openTitles?.length, `${language}/${genre.key} has nothing to search`);
    }
  }
});

test('genresFor lists Arabic titles in Arabic script and French ones without it', () => {
  for (const genre of genresFor('ar')) {
    for (const title of genre.famousTitles ?? []) assert.ok(ARABIC.test(title), `ar/${genre.key}: ${title}`);
  }
  for (const genre of genresFor('fr')) {
    for (const title of genre.famousTitles ?? []) assert.ok(!ARABIC.test(title), `fr/${genre.key}: ${title}`);
  }
});

test('genreLabelKey has a name in English, French and Arabic for every genre of every language', () => {
  for (const language of APP_LANGUAGES) {
    for (const genre of genresFor(language)) {
      assert.equal(genreLabelKey(genre.key), `genres.${genre.key}`);
      for (const [name, locale] of Object.entries({ en, fr, ar })) {
        assert.ok(locale.genres[genre.key], `${name} has no name for the genre ${genre.key}`);
      }
    }
  }
});

test('genreByKey only finds a genre in a language that has it', () => {
  assert.equal(genreByKey('palestine', 'ar')?.key, 'palestine');
  assert.equal(genreByKey('palestine', 'en'), undefined);
  assert.equal(genreByKey('tragedy', 'fr'), undefined);
});

test('genreKeysIn keeps the picked genres of a language, in the order of its shelves', () => {
  assert.deepEqual(genreKeysIn(['detective', 'novel', 'tragedy'], 'fr'), ['novel', 'detective']);
  assert.deepEqual(genreKeysIn(['palestine'], 'en'), []);
});

test('shelfGenreKeys falls back to the defaults of the language when no favourite is left', () => {
  assert.deepEqual(shelfGenreKeys(['romance', 'heritage'], 'ar'), ['heritage', 'romance']);
  for (const language of APP_LANGUAGES) {
    const defaults = shelfGenreKeys([], language);
    assert.ok(defaults.length > 0);
    for (const key of defaults) assert.ok(genreByKey(key, language), `${language} default ${key} is not one of its genres`);
  }
  // Tragedy is an English shelf only: French shows its own defaults.
  assert.deepEqual(shelfGenreKeys(['tragedy'], 'fr'), shelfGenreKeys([], 'fr'));
});
