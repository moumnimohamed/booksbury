import { useShallow } from 'zustand/react/shallow';

import { selectTextBooks, useTextBookStore } from '@/store/textBookStore';
import type { ReadingPosition, TextBook } from '@/types/textBook';

/** Every text book, most recently added first. */
export const useTextBooks = (): TextBook[] => {
  return useTextBookStore(useShallow(selectTextBooks));
};

export const useTextBook = (id: string | null | undefined): TextBook | undefined => {
  return useTextBookStore((state) => (id ? state.books[id] : undefined));
};

export const useReadingPosition = (id: string | null | undefined): ReadingPosition | undefined => {
  return useTextBookStore((state) => (id ? state.positions[id] : undefined));
};
