/** The languages the app can be used in, which are also the languages it offers books in. */
export const APP_LANGUAGES = ['en', 'fr', 'ar'] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

export const DEFAULT_APP_LANGUAGE: AppLanguage = 'en';

/**
 * How each language shows in a picker: a short badge in its own script and its
 * own name. Never translated: someone who picked the wrong language must still
 * be able to read their own.
 */
export const LANGUAGE_MARKS: Record<AppLanguage, { badge: string; name: string }> = {
  en: { badge: 'En', name: 'English' },
  fr: { badge: 'Fr', name: 'Français' },
  ar: { badge: 'ع', name: 'العربية' },
};

export const isAppLanguage = (value: unknown): value is AppLanguage => APP_LANGUAGES.some((language) => language === value);

/** Arabic is written right to left: the whole layout mirrors. */
export const isRtlLanguage = (language: AppLanguage): boolean => language === 'ar';

/** The app language for a phone language code like "fr" or "ar-MA". English when the app does not have it. */
export const toAppLanguage = (code: string | null | undefined): AppLanguage => {
  const language = (code ?? '').toLowerCase().split(/[-_]/)[0];
  return isAppLanguage(language) ? language : DEFAULT_APP_LANGUAGE;
};

/** `true` when going from one language to the other flips the layout, which needs an app restart. */
export const changesDirection = (from: AppLanguage, to: AppLanguage): boolean => isRtlLanguage(from) !== isRtlLanguage(to);
