import { useShallow } from 'zustand/react/shallow';

import { selectBooks, useLibraryStore } from '@/store/libraryStore';
import { usePlayerStore } from '@/store/playerStore';
import { useProgressStore } from '@/store/progressStore';
import type { Audiobook, PlaybackProgress } from '@/types/audiobook';

/** Every book of the library, most recently added first. */
export function useBooks(): Audiobook[] {
  return useLibraryStore(useShallow(selectBooks));
}

export function useBook(id: string | null | undefined): Audiobook | undefined {
  return useLibraryStore((state) => (id ? state.books[id] : undefined));
}

export function useBookProgress(id: string | null | undefined): PlaybackProgress | undefined {
  return useProgressStore((state) => (id ? state.progress[id] : undefined));
}

/** The book loaded in the player, if any. */
export function usePlayerBook(): Audiobook | undefined {
  const bookId = usePlayerStore((state) => state.bookId);
  return useBook(bookId);
}

/** The book to feature: the last one listened to, otherwise the newest. */
export function useFeaturedBook(): Audiobook | undefined {
  const lastListenedId = useProgressStore((state) => {
    let latest: PlaybackProgress | undefined;
    for (const entry of Object.values(state.progress)) {
      if (!latest || entry.updatedAt > latest.updatedAt) latest = entry;
    }
    return latest?.bookId ?? null;
  });
  return useLibraryStore(
    (state) => (lastListenedId ? state.books[lastListenedId] : undefined) ?? state.books[state.order[0] ?? ''],
  );
}
