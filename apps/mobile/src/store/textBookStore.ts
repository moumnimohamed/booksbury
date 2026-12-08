import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { storageKey } from '@/services/storage/keyValueStore';
import { textBookFiles } from '@/services/storage/textBookFiles';
import type { ReadingPosition, TextBook } from '@/types/textBook';
import type { AppLanguage } from '@/utils/appLanguage';
import type { ParsedTextBook } from '@/utils/plainTextBook';

type TextBookState = {
  /** Book ids, most recently added first. */
  order: string[];
  books: Record<string, TextBook>;
  positions: Record<string, ReadingPosition>;
  isHydrated: boolean;
};

type TextBookActions = {
  /** Stores the chapters and adds the book. Resolves with its id. */
  addBook: (parsed: ParsedTextBook, options: { language: AppLanguage; source: TextBook['source'] }) => Promise<string>;
  /** Deletes the book and its texts. Stop reading it aloud first (`readAloudService.stopIfReading`). */
  removeBook: (id: string) => void;
  setPosition: (id: string, chapterIndex: number, sentenceIndex: number, sentenceCount: number, isFinished?: boolean) => void;
  clear: () => void;
};

const newBookId = (): string => `txt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const useTextBookStore = create<TextBookState & TextBookActions>()(
  persist(
    (set, get) => ({
      order: [],
      books: {},
      positions: {},
      isHydrated: false,

      addBook: async (parsed, { language, source }) => {
        const id = newBookId();
        const chapters = parsed.chapters.filter((chapter) => chapter.text.trim().length > 0);
        await textBookFiles.saveChapters(
          id,
          chapters.map((chapter) => chapter.text),
        );
        const book: TextBook = {
          id,
          title: parsed.title,
          author: parsed.author,
          language,
          source,
          chapters: chapters.map((chapter, index) => ({ id: `${id}_${index}`, index, title: chapter.title, charCount: chapter.text.length })),
          cover: null,
          addedAt: Date.now(),
        };
        set((state) => ({ order: [id, ...state.order], books: { ...state.books, [id]: book } }));
        return id;
      },

      removeBook: (id) => {
        if (!get().books[id]) return;
        set((state) => {
          const books = { ...state.books };
          const positions = { ...state.positions };
          delete books[id];
          delete positions[id];
          return { order: state.order.filter((bookId) => bookId !== id), books, positions };
        });
        textBookFiles.remove(id);
      },

      setPosition: (id, chapterIndex, sentenceIndex, sentenceCount, isFinished = false) => {
        if (!get().books[id]) return;
        set((state) => ({ positions: { ...state.positions, [id]: { chapterIndex, sentenceIndex, sentenceCount, isFinished, updatedAt: Date.now() } } }));
      },

      clear: () => {
        get().order.forEach((id) => textBookFiles.remove(id));
        set({ order: [], books: {}, positions: {} });
      },
    }),
    {
      name: storageKey('text-books'),
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ order, books, positions }) => ({ order, books, positions }),
      onRehydrateStorage: () => () => {
        useTextBookStore.setState({ isHydrated: true });
      },
    },
  ),
);

/** Text books in display order. Use with `useShallow` or inside effects. */
export const selectTextBooks = (state: TextBookState): TextBook[] => state.order.map((id) => state.books[id]).filter((book): book is TextBook => !!book);
