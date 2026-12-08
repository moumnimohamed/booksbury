import { getLocales } from 'expo-localization';

import { toAppLanguage, type AppLanguage } from '@/utils/appLanguage';

/** The phone's first language when the app has it (English, French or Arabic), otherwise English. */
export const systemLanguage = (): AppLanguage => {
  try {
    return toAppLanguage(getLocales()[0]?.languageCode);
  } catch {
    return toAppLanguage(null);
  }
};
