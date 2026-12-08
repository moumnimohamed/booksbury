import { toast } from 'sonner-native';

import { i18n } from '@/i18n/i18n';
import { useSettingsStore } from '@/store/settingsStore';
import { changesDirection, type AppLanguage } from '@/utils/appLanguage';
import { confirmAction } from '@/utils/confirm';

import { applyLayoutDirection } from './layoutDirection';

/** Set once the learner was asked to reopen the app, until the next launch. */
let hasAskedToReopen = false;

/**
 * Makes the layout follow the saved language, restarting the app when the
 * reading direction changes. When the restart cannot be done, a toast asks to
 * reopen the app.
 *
 * The settings are saved before this runs. AsyncStorage handles its writes one
 * after the other, and `applyLayoutDirection` awaits a write of its own before
 * restarting, so the language is on disk by then.
 */
export const followLanguageDirection = async (language: AppLanguage): Promise<void> => {
  const result = await applyLayoutDirection(language);
  // The onboarding calls this on every page swipe after the language page: the request to reopen shows once per launch, not on each swipe.
  if (result !== 'manual' || hasAskedToReopen) return;
  hasAskedToReopen = true;
  toast(i18n.t('language.restartManual'));
};

/**
 * Changes the app language from Profile. English and French switch at once.
 * To or from Arabic, the learner first accepts the restart.
 */
export const switchLanguage = async (language: AppLanguage): Promise<void> => {
  const settings = useSettingsStore.getState();
  if (settings.language === language) return;
  if (changesDirection(settings.language, language)) {
    const isAccepted = await confirmAction({
      title: i18n.t('language.restartTitle'),
      message: i18n.t('language.restartMessage'),
      confirmLabel: i18n.t('language.restartConfirm'),
      cancelLabel: i18n.t('common.cancel'),
    });
    if (!isAccepted) return;
  }
  settings.setLanguage(language);
  await followLanguageDirection(language);
};
