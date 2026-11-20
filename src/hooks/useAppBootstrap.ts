import { useEffect, useState } from 'react';

import { playerService } from '@/services/audio/playerService';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';

/**
 * Loads persisted data and restores the last player session.
 * Returns `true` once the app is ready to render.
 */
export function useAppBootstrap(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async (): Promise<void> => {
      await Promise.all([useLibraryStore.getState().hydrate(), useProgressStore.getState().hydrate()]);
      try {
        await playerService.initialize();
        await playerService.restoreLastSession();
      } catch {
        // The app is still usable without a restored session.
      }
      if (!cancelled) setReady(true);
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  return ready;
}
