import { useEffect, useState } from 'react';

import { setI18nLanguage } from '@/i18n/i18n';
import { applyLayoutDirection } from '@/services/app/layoutDirection';
import { playerService } from '@/services/audio/playerService';
import { migrateLegacyAiKeys } from '@/services/cover/connectedAis';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { settingsReady, useSettingsStore } from '@/store/settingsStore';

/**
 * Loads persisted data and restores the last player session.
 * Returns `true` once the app is ready to render.
 */
export const useAppBootstrap = (): boolean => {
  const [isAppReady, setIsAppReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async (): Promise<void> => {
      // Settings decide whether the onboarding shows, so they are read before the first screen.
      await Promise.all([useLibraryStore.getState().hydrate(), useProgressStore.getState().hydrate(), settingsReady()]);
      // The texts and the reading direction follow the saved language before the first screen.
      // A direction that does not match yet (Arabic) restarts the app once: the splash stays up meanwhile.
      // Until the learner picks a language, the app is in the phone's.
      useSettingsStore.getState().followSystemLanguage();
      const { language } = useSettingsStore.getState();
      setI18nLanguage(language);
      if ((await applyLayoutDirection(language)) === 'restarting') return;
      // A ChatGPT key saved by an older version moves to its new name.
      await migrateLegacyAiKeys().catch(() => undefined);
      try {
        await playerService.initialize();
        await playerService.restoreLastSession();
      } catch {
        // The app is still usable without a restored session.
      }
      if (!cancelled) setIsAppReady(true);
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  return isAppReady;
};
