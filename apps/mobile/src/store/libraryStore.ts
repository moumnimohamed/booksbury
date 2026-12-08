import { create } from 'zustand';
import { toast } from 'sonner-native';

import { i18n } from '@/i18n/i18n';
import { audioSourceService } from '@/services/audio/audioSourceService';
import { CoverError, coverService, withRetry } from '@/services/cover/coverService';
import { toastPainted } from '@/services/cover/paintToast';
import { libraryRepository } from '@/services/storage/libraryRepository';
import { useSettingsStore } from '@/store/settingsStore';
import type { Audiobook, AudioSource, BookCover, Chapter } from '@/types/audiobook';
import { applyDuration } from '@/utils/chapterParser';

type LibraryState = {
  /** Book ids, most recently added first. */
  order: string[];
  books: Record<string, Audiobook>;
  isHydrated: boolean;
  /** Books whose cover is being generated. */
  paintingCovers: Record<string, true>;
};

type LibraryActions = {
  hydrate: () => Promise<void>;
  addBook: (book: Audiobook) => Promise<void>;
  removeBook: (id: string) => Promise<void>;
  toggleSaved: (id: string) => Promise<void>;
  setAudioSource: (id: string, source: AudioSource | null) => Promise<void>;
  setChapters: (id: string, description: string, chapters: Chapter[]) => Promise<void>;
  setCover: (id: string, cover: BookCover | null) => Promise<void>;
  /**
   * Generates a cover from the title and author and shows it instead of the
   * video thumbnail. A toast says which service painted it, or why none did.
   */
  generateCover: (id: string) => Promise<void>;
  /** Called by the player once the real length of the audio is known. */
  setDuration: (id: string, durationSec: number) => Promise<void>;
  clear: () => void;
};

export const useLibraryStore = create<LibraryState & LibraryActions>()((set, get) => {
  const patch = async (id: string, changes: Partial<Audiobook>): Promise<void> => {
    const current = get().books[id];
    if (!current) return;
    const updated = { ...current, ...changes };
    set((state) => ({ books: { ...state.books, [id]: updated } }));
    await libraryRepository.updateBook(updated);
  };

  return {
    order: [],
    books: {},
    isHydrated: false,
    paintingCovers: {},

    hydrate: async () => {
      try {
        const snapshot = await libraryRepository.load();
        set({ ...snapshot, isHydrated: true });
      } catch {
        // Start with an empty library instead of blocking the app.
        set({ isHydrated: true });
      }
    },

    addBook: async (book) => {
      const order = [book.id, ...get().order.filter((id) => id !== book.id)];
      set((state) => ({ order, books: { ...state.books, [book.id]: book } }));
      await libraryRepository.saveBook(book, order);
    },

    removeBook: async (id) => {
      const book = get().books[id];
      if (!book) return;
      const order = get().order.filter((bookId) => bookId !== id);
      set((state) => {
        const books = { ...state.books };
        delete books[id];
        return { order, books };
      });
      audioSourceService.discard(book.audioSource);
      coverService.discard(book.cover);
      await libraryRepository.deleteBook(id, order);
    },

    toggleSaved: async (id) => {
      const book = get().books[id];
      if (book) await patch(id, { saved: !book.saved });
    },

    setAudioSource: async (id, source) => {
      const previous = get().books[id]?.audioSource ?? null;
      await patch(id, { audioSource: source });
      const replacedFile = previous?.kind === 'file' && !(source?.kind === 'file' && source.fileName === previous.fileName);
      if (replacedFile) audioSourceService.discard(previous);
    },

    setChapters: (id, description, chapters) => patch(id, { description, chapters }),

    setCover: async (id, cover) => {
      const previous = get().books[id]?.cover;
      await patch(id, { cover });
      if (previous && previous.fileName !== cover?.fileName) coverService.discard(previous);
    },

    generateCover: async (id) => {
      const book = get().books[id];
      if (!book || get().paintingCovers[id]) return;
      set((state) => ({ paintingCovers: { ...state.paintingCovers, [id]: true } }));
      try {
        const painted = await withRetry(() => coverService.paintBookCover(book, useSettingsStore.getState().kidsMode));
        const cover = painted.cover;
        // The book may have been deleted while its cover was being painted.
        if (!get().books[id]) {
          coverService.discard(cover);
          return;
        }
        await get().setCover(id, cover);
        toastPainted(i18n.t('book.coverReady'), painted);
      } catch (error) {
        const message = error instanceof Error && error.message ? error.message : i18n.t('book.coverFailed');
        // Busy services are a wait, not a failure.
        if (error instanceof CoverError && error.retryAfterSec !== null) toast.info(i18n.t('book.coverServicesBusy'), { description: message });
        else toast.error(i18n.t('book.coverNone'), { description: message });
      } finally {
        set((state) => {
          const paintingCovers = { ...state.paintingCovers };
          delete paintingCovers[id];
          return { paintingCovers };
        });
      }
    },

    setDuration: async (id, durationSec) => {
      const book = get().books[id];
      if (!book || !(durationSec > 0) || Math.abs(book.durationSec - durationSec) < 1) return;
      await patch(id, { durationSec, chapters: applyDuration(book.chapters, durationSec) });
    },

    clear: () => set({ order: [], books: {} }),
  };
});

/** Books in display order. Use with `useShallow` or inside effects. */
export const selectBooks = (state: LibraryState): Audiobook[] => state.order.map((id) => state.books[id]).filter((book): book is Audiobook => !!book);
