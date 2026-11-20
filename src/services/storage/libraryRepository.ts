import type { Audiobook } from '@/types/audiobook';

import { readJson, readManyJson, removeKeys, storageKey, writeJson } from './keyValueStore';

/**
 * Persistence of the imported audiobooks.
 *
 * Each book lives under its own key and a small index keeps the order. A book
 * is a few kilobytes of metadata and chapters, so updating one never rewrites
 * the whole library and no entry gets close to platform row limits. Audio
 * files are never stored here, only a reference to them.
 */
const INDEX_KEY = storageKey('library', 'index');
const bookKey = (id: string): string => storageKey('book', id);

export type LibrarySnapshot = {
  order: string[];
  books: Record<string, Audiobook>;
};

export const libraryRepository = {
  async load(): Promise<LibrarySnapshot> {
    const index = (await readJson<string[]>(INDEX_KEY)) ?? [];
    const stored = await readManyJson<Audiobook>(index.map(bookKey));
    const books: Record<string, Audiobook> = {};
    const order: string[] = [];
    stored.forEach((book) => {
      if (book) {
        books[book.id] = book;
        order.push(book.id);
      }
    });
    return { order, books };
  },

  async saveBook(book: Audiobook, order: readonly string[]): Promise<void> {
    await writeJson(bookKey(book.id), book);
    await writeJson(INDEX_KEY, order);
  },

  async updateBook(book: Audiobook): Promise<void> {
    await writeJson(bookKey(book.id), book);
  },

  async deleteBook(id: string, order: readonly string[]): Promise<void> {
    await writeJson(INDEX_KEY, order);
    await removeKeys(bookKey(id));
  },
};
