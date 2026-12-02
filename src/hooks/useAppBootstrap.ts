import { useEffect, useState } from 'react';

import { playerService } from '@/services/audio/playerService';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { settingsReady } from '@/store/settingsStore';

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
      await Promise.all([
        useLibraryStore.getState().hydrate(),
        useProgressStore.getState().hydrate(),
        settingsReady(),
      ]);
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
