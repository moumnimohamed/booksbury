import { useEffect } from 'react';

import { setI18nLanguage } from '@/i18n/i18n';
import { useSettingsStore } from '@/store/settingsStore';

/** Keeps the texts in the language of the settings, as soon as it changes. */
export const useLanguageSync = (): void => {
  const language = useSettingsStore((state) => state.language);
  useEffect(() => {
    setI18nLanguage(language);
  }, [language]);
};
