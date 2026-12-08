import { createInstance } from 'i18next';

import { ar } from '../../src/i18n/locales/ar.ts';
import { en } from '../../src/i18n/locales/en.ts';
import { fr } from '../../src/i18n/locales/fr.ts';

/**
 * The app's real `t` for a language, for utils that take one. Same setup as
 * src/i18n/i18n.ts, without React.
 */
export const translatorFor = (language = 'en') => {
  const instance = createInstance();
  void instance.init({
    resources: { en: { translation: en }, fr: { translation: fr }, ar: { translation: ar } },
    lng: language,
    fallbackLng: 'en',
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance.t.bind(instance);
};
