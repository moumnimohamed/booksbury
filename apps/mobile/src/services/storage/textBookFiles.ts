import { Directory, File, Paths } from 'expo-file-system';

/**
 * Chapter texts of the text books, one UTF-8 file per chapter in
 * documents/texts/<bookId>/. A novel is about 0.5 to 1 MB of text: far too
 * much for an AsyncStorage entry, and a chapter is only read when it is open.
 */
const TEXTS_DIRECTORY = 'texts';

const bookDirectory = (bookId: string): Directory => new Directory(Paths.document, TEXTS_DIRECTORY, bookId);

const chapterFile = (bookId: string, index: number): File => new File(bookDirectory(bookId), `${index}.txt`);

export const textBookFiles = {
  async saveChapters(bookId: string, texts: readonly string[]): Promise<void> {
    const directory = bookDirectory(bookId);
    if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
    for (const [index, text] of texts.entries()) {
      const file = chapterFile(bookId, index);
      if (!file.exists) file.create();
      await file.write(text);
    }
  },

  async readChapter(bookId: string, index: number): Promise<string> {
    const file = chapterFile(bookId, index);
    return file.exists ? file.text() : '';
  },

  remove(bookId: string): void {
    const directory = bookDirectory(bookId);
    if (directory.exists) directory.delete();
  },
};
