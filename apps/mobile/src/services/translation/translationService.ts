import translate, { languages } from 'google-translate-api-x';

/**
 * Free translation of flashcards with `google-translate-api-x`, which calls
 * the endpoint of the Google Translate web page. No account or key is needed.
 *
 * Things to know: the text is sent to Google, and the endpoint is not an
 * official API, so it can be rate limited or change without notice (like the
 * YouTube access of the app). Results are saved on the cards, so a card
 * translated once works offline.
 */

export type TranslationLanguage = { code: string; name: string };

/** Every language the service can translate to, sorted by name. */
export const TRANSLATION_LANGUAGES: TranslationLanguage[] = Object.entries(languages as unknown as Record<string, string>)
  .filter(([code]) => code !== 'auto')
  .map(([code, name]) => ({ code, name }))
  .sort((a, b) => a.name.localeCompare(b.name));

const names = new Map(TRANSLATION_LANGUAGES.map((language) => [language.code, language.name]));

export const languageName = (code: string): string => {
  return names.get(code) ?? code;
};

/** The phone's language if it can be translated to, otherwise English. */
export const deviceLanguage = (): string => {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    const code = locale.split('-')[0];
    return names.has(code) ? code : 'en';
  } catch {
    return 'en';
  }
};

export const translationService = {
  /** Translates `text` to the language `to`. The source language is detected. */
  async translate(text: string, to: string): Promise<string> {
    try {
      const result = await translate(text, { from: 'auto', to });
      return result.text;
    } catch {
      throw new Error('The translation service did not answer. Check your connection and try again.');
    }
  },
};
