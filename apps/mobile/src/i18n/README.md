# App texts (i18n)

The app runs in English, French and Arabic (`src/utils/appLanguage.ts`). The texts are in `locales/`, read through i18next and react-i18next (`i18n.ts`). English is the source language.

## Files

- `locales/en/<area>.ts` holds the English texts of one area (`home`, `study`, `profile`, ...) as `export const <area> = { ... }`.
- `locales/fr/<area>.ts` and `locales/ar/<area>.ts` hold the same keys, typed `LocaleOf<typeof source>`, so a missing key is a type error.
- `locales/en.ts`, `fr.ts`, `ar.ts` put the areas together. A key is read as `area.key`, for example `t('home.cardsWaiting', { count })`.
- `tests/locales.test.mjs` checks that French and Arabic have the keys and `{{values}}` of English, and that Arabic has its six plural forms.

## Reading a text

In a component or a hook:

```tsx
const { t } = useTranslation(); // from 'react-i18next'
<Text>{t('home.greeting', { name })}</Text>
```

`t` changes when the language changes, so the React Compiler re-renders correctly. Never call `i18n.t()` during render.

Outside components (stores, services, event handlers in plain modules), at the moment the text is shown:

```ts
import { i18n } from '@/i18n/i18n';
toast.error(i18n.t('errors.network'));
```

Never keep a translated text in a module-level constant: the language is only known once the settings are read, and it can change. A map of labels becomes a map of keys, read with `t` when rendered:

```ts
const THEME_LABELS = { light: 'profile.themeLight', dark: 'profile.themeDark', system: 'profile.themeAuto' } as const;
// in the component: t(THEME_LABELS[theme])
```

Pure helpers in `src/utils/` that build a sentence take the translator as a parameter, typed `TFunction` (`import type { TFunction } from 'i18next'`), so they stay testable. Tests get the real one from `tests/helpers/translator.mjs` (`translatorFor('en')`).

## Writing a text

- Keys are camelCase and say what the text is for (`deleteConfirmTitle`), not what it says.
- Values go in double braces: `'Salam {{name}}'`.
- Counted texts use i18next plurals, read with `t('area.key', { count })`:
  - English and French: `key_one`, `key_other`.
  - Arabic: all six, `key_zero`, `key_one`, `key_two`, `key_few`, `key_many`, `key_other`.
- Never build a sentence by gluing translated pieces: word order differs between languages. One key per sentence, with values.
- Screen-reader texts (`accessibilityLabel`, `accessibilityHint`) are translated too.
- Shared words (Cancel, Save, Back, Close, Delete, Try again...) are in `common`.
- Not translated: book titles, author names, AI and company names, YouTube search words, the language names in the language picker.
- Dates and numbers use the app language: `i18n.language` (or `useTranslation().i18n.language`) as the locale of `toLocaleDateString` and friends.

## Voice

- Short, warm and never a reproach (DESIGN.md).
- Dunkey's own words stay in every language: Salam, Yalla, Mzyan. In Arabic they are written سلام, يلا, مزيان.
- French says "tu".
- Arabic is simple Modern Standard Arabic, without vowel marks, addressing the learner in the masculine singular where a gender cannot be avoided. Dunkey's name is written in Arabic: دنكي.
