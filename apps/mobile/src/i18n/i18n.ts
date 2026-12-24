// Hermes has no Intl.PluralRules, which i18next needs to pick a plural form (Arabic has six).
import 'intl-pluralrules';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_APP_LANGUAGE, type AppLanguage } from '../utils/appLanguage';

import { ar } from './locales/ar';
import { en } from './locales/en';
import { fr } from './locales/fr';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    // English is the source: a key missing from en.ts is a type error at the call site.
    resources: { translation: typeof en };
  }
}

/**
 * The app's texts. Components read them with `useTranslation()`. Code outside
 * components (stores, services) calls `i18n.t()` at the moment it shows a text,
 * never at module level: the language is only known once the settings are read.
 */
export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fr: { translation: fr }, ar: { translation: ar } },
  lng: DEFAULT_APP_LANGUAGE,
  fallbackLng: DEFAULT_APP_LANGUAGE,
  // The resources are bundled, so the texts are there on the first render.
  initAsync: false,
  // React escapes what it renders.
  interpolation: { escapeValue: false },
});

export const setI18nLanguage = (language: AppLanguage): void => {
  if (i18n.language !== language) void i18n.changeLanguage(language);
};
