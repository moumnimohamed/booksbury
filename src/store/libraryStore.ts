import { create } from 'zustand';

import { audioSourceService } from '@/services/audio/audioSourceService';
import { coverService } from '@/services/cover/coverService';
import { libraryRepository } from '@/services/storage/libraryRepository';
import type { Audiobook, AudioSource, BookCover, Chapter } from '@/types/audiobook';
import { applyDuration } from '@/utils/chapterParser';

type LibraryState = {
  /** Book ids, most recently added first. */
  order: string[];
  books: Record<string, Audiobook>;
  hydrated: boolean;
};

type LibraryActions = {
  hydrate: () => Promise<void>;
  addBook: (book: Audiobook) => Promise<void>;
  removeBook: (id: string) => Promise<void>;
  toggleSaved: (id: string) => Promise<void>;
  setAudioSource: (id: string, source: AudioSource | null) => Promise<void>;
  setChapters: (id: string, description: string, chapters: Chapter[]) => Promise<void>;
  setCover: (id: string, cover: BookCover | null) => Promise<void>;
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
    hydrated: false,

    hydrate: async () => {
      try {
        const snapshot = await libraryRepository.load();
        set({ ...snapshot, hydrated: true });
      } catch {
        // Start with an empty library instead of blocking the app.
        set({ hydrated: true });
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
      const replacedFile =
        previous?.kind === 'file' && !(source?.kind === 'file' && source.fileName === previous.fileName);
      if (replacedFile) audioSourceService.discard(previous);
    },

    setChapters: (id, description, chapters) => patch(id, { description, chapters }),

    setCover: async (id, cover) => {
      const previous = get().books[id]?.cover;
      await patch(id, { cover });
      if (previous && previous.fileName !== cover?.fileName) coverService.discard(previous);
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
export const selectBooks = (state: LibraryState): Audiobook[] =>
  state.order.map((id) => state.books[id]).filter((book): book is Audiobook => !!book);
