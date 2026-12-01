import { useEffect, useState } from 'react';

import { playerService } from '@/services/audio/playerService';
import { useLibraryStore } from '@/store/libraryStore';
import { useProgressStore } from '@/store/progressStore';
import { settingsReady } from '@/store/settingsStore';

/**
 * Loads persisted data and restores the last player session.
 * Returns `true` once the app is ready to render.
 */
export function useAppBootstrap(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async (): Promise<void> => {
      // Settings decide whether the onboarding shows, so they are read before the first screen.
      await Promise.all([
        useLibraryStore.getState().hydrate(),
        useProgressStore.getState().hydrate(),
        settingsReady(),
      ]);
      // Books no longer get painted covers. Delete the ones made before, so
      // every book shows its video thumbnail and no image is left on disk.
      const library = useLibraryStore.getState();
      await Promise.all(
        Object.values(library.books)
          .filter((book) => book.cover)
          .map((book) => library.setCover(book.id, null).catch(() => undefined)),
      );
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
