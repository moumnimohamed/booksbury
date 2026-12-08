import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ar } from '../src/i18n/locales/ar.ts';
import { en } from '../src/i18n/locales/en.ts';
import { fr } from '../src/i18n/locales/fr.ts';

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;

/** Every text of a locale as "path.to.key" -> text. */
const flatten = (node, prefix = '') =>
  Object.entries(node).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? [[path, value]] : flatten(value, path);
  });

/** Keys without their plural suffix: Arabic has six plural forms where English has two. */
const baseKeys = (locale) => new Set(flatten(locale).map(([path]) => path.replace(PLURAL_SUFFIX, '')));

/** The `{{values}}` used by each base key, over all its plural forms. */
const placeholders = (locale) => {
  const byKey = new Map();
  for (const [path, text] of flatten(locale)) {
    const key = path.replace(PLURAL_SUFFIX, '');
    const names = byKey.get(key) ?? new Set();
    for (const match of text.matchAll(/\{\{\s*(\w+)[^}]*\}\}/g)) names.add(match[1]);
    byKey.set(key, names);
  }
  return byKey;
};

const TRANSLATIONS = { fr, ar };

test('fr and ar hold exactly the keys of en', () => {
  const expected = [...baseKeys(en)].sort();
  for (const [name, locale] of Object.entries(TRANSLATIONS)) {
    assert.deepEqual([...baseKeys(locale)].sort(), expected, `${name} keys differ from en`);
  }
});

test('fr and ar never leave a text empty', () => {
  for (const [name, locale] of Object.entries(TRANSLATIONS)) {
    for (const [path, text] of flatten(locale)) {
      assert.ok(text.trim().length > 0, `${name}: ${path} is empty`);
    }
  }
});

test('fr and ar only use the {{values}} that en gives for the same key', () => {
  const expected = placeholders(en);
  for (const [name, locale] of Object.entries(TRANSLATIONS)) {
    for (const [key, names] of placeholders(locale)) {
      for (const value of names) {
        assert.ok(expected.get(key)?.has(value), `${name}: ${key} uses {{${value}}}, which en does not give`);
      }
    }
  }
});

test('ar gives the six Arabic plural forms for every counted text', () => {
  const forms = ['zero', 'one', 'two', 'few', 'many', 'other'];
  const paths = new Set(flatten(ar).map(([path]) => path));
  const counted = new Set(
    flatten(en)
      .filter(([path]) => PLURAL_SUFFIX.test(path))
      .map(([path]) => path.replace(PLURAL_SUFFIX, '')),
  );
  for (const key of counted) {
    for (const form of forms) {
      assert.ok(paths.has(`${key}_${form}`), `ar: ${key}_${form} is missing`);
    }
  }
});
